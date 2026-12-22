// D1 implementation of the small object-store contract used by Think Tank India.
// Domain services do not know which persistence provider supplies it.
const MAX_OBJECT_BYTES = 1_800_000
const FIELDS = 'key, body, etag, uploaded, custom_metadata, size_bytes'
const META_FIELDS = 'key, etag, uploaded, custom_metadata, size_bytes'
const encoder = new TextEncoder()
const metadata = row => ({
  key: row.key,
  etag: row.etag,
  uploaded: new Date(row.uploaded),
  customMetadata: JSON.parse(row.custom_metadata),
  size: row.size_bytes,
})
const object = row => row ? {
  ...metadata(row),
  json: async () => JSON.parse(row.body),
  text: async () => row.body,
} : null
function validKey(key) {
  if (typeof key !== 'string' || !key || encoder.encode(key).length > 1024) throw Error('Invalid storage key')
  return key
}
function prefixEnd(prefix) {
  const chars = Array.from(prefix)
  while (chars.length) {
    const cp = chars.pop().codePointAt(0)
    if (cp < 0x10ffff) return chars.join('') + String.fromCodePoint(cp + 1)
  }
  return null
}
function verify(result) {
  if (result?.success !== true) throw Error('D1 storage operation failed')
  return result
}
export function createD1ObjectStore(db) {
  if (!db || typeof db.prepare !== 'function') throw Error('Missing D1 binding')
  const query = (sql, ...args) => db.prepare(sql).bind(...args)
  async function get(key) {
    return object(await query(`SELECT ${FIELDS} FROM storage_objects WHERE key = ?`, validKey(key)).first())
  }
  async function getMany(keys) {
    const found = new Map()
    const distinct = [...new Set(keys.map(validKey))]
    // Bound query size and response memory; one query replaces dozens of R2 reads.
    for (let i = 0; i < distinct.length; i += 20) {
      const chunk = distinct.slice(i, i + 20)
      const placeholders = chunk.map(() => '?').join(',')
      const {results} = verify(await query(`SELECT ${FIELDS} FROM storage_objects WHERE key IN (${placeholders})`, ...chunk).all())
      for (const row of results) found.set(row.key, object(row))
    }
    return found
  }
  async function put(key, body, options = {}) {
    validKey(key)
    if (typeof body !== 'string') throw Error('Expected JSON document')
    JSON.parse(body)
    const custom = JSON.stringify(options.customMetadata ?? {})
    const size = encoder.encode(body).length
    if (size + encoder.encode(key).length + encoder.encode(custom).length > MAX_OBJECT_BYTES) throw Error('Document exceeds storage row limit')
    const etag = crypto.randomUUID()
    const uploaded = new Date().toISOString()
    const values = [key, body, etag, uploaded, custom, size]
    const match = options.onlyIf
    let result
    if (!match) {
      result = await query(`INSERT INTO storage_objects (${FIELDS}) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET body=excluded.body, etag=excluded.etag, uploaded=excluded.uploaded,
        custom_metadata=excluded.custom_metadata, size_bytes=excluded.size_bytes`, ...values).run()
    } else if (Object.keys(match).length === 1 && match.etagDoesNotMatch === '*') {
      result = await query(`INSERT INTO storage_objects (${FIELDS}) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(key) DO NOTHING`, ...values).run()
    } else if (Object.keys(match).length === 1 && typeof match.etagMatches === 'string' && match.etagMatches !== '*') {
      // Single atomic SQL statement: stale writers cannot overwrite a newer revision.
      result = await query('UPDATE storage_objects SET body=?, etag=?, uploaded=?, custom_metadata=?, size_bytes=? WHERE key=? AND etag=?',
        body, etag, uploaded, custom, size, key, match.etagMatches).run()
    } else {
      throw Error('Unsupported conditional write')
    }
    const {meta} = verify(result)
    if (!meta?.changes) return null
    return {key, etag, uploaded: new Date(uploaded), customMetadata: JSON.parse(custom), size}
  }
  async function list({prefix = '', cursor, limit = 1000} = {}) {
    if (typeof prefix !== 'string' || !Number.isInteger(limit) || limit < 1 || limit > 1000) throw Error('Invalid storage listing')
    if (cursor != null && (typeof cursor !== 'string' || !cursor.startsWith(prefix))) throw Error('Invalid storage cursor')
    const lower = cursor ?? prefix
    const upper = prefixEnd(prefix)
    const where = ['key ' + (cursor == null ? '>=' : '>') + ' ?']
    const params = [lower]
    if (upper !== null) { where.push('key < ?'); params.push(upper) }
    const {results} = verify(await query(`SELECT ${META_FIELDS} FROM storage_objects WHERE ${where.join(' AND ')} ORDER BY key LIMIT ?`, ...params, limit + 1).all())
    const truncated = results.length > limit
    const objects = results.slice(0, limit).map(metadata)
    return {objects, truncated, ...(truncated ? {cursor: objects.at(-1).key} : {})}
  }
  async function remove(key) {
    verify(await query('DELETE FROM storage_objects WHERE key=?', validKey(key)).run())
  }
  return {get, getMany, put, list, delete: remove}
}
