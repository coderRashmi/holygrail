// spark-adapter.mjs — canonical spark rows extractor for Worker bundle
// No external imports (codes and valid-set inlined; maps all known status values)
// Merge priority: ap (actionReview) wins as most recent; adjusted per spark-status.js
// evidence that sparkSupplement is preferred over base plugs when available.

export const ADAPTER_VERSION = 'v1'

// _ADAPTER_ prefix avoids name collision when bundled alongside spark-weights.mjs / scoring.mjs
const _ADAPTER_CODES = 'MACHINE'.split('').flatMap(l => [1,2,3].map(n => l+n))
const _ADAPTER_VALID = new Set(['Live','Watch','Adverse','Neutral'])

// _normStatus: internal status normaliser — not exported to avoid bundle name conflicts.
// Maps extended status vocabulary to the four canonical values or '' for unknown.
function _normStatus(raw) {
  if (!raw) return ''
  const s = String(raw)
  if (_ADAPTER_VALID.has(s)) return s
  if (s === 'Strongly live') return 'Live'
  if (s === 'Severely adverse') return 'Adverse'
  if (['Both','Upcoming','Emerging'].includes(s)) return 'Watch'
  if (['Inactive','Expired','Unverified','N/A'].includes(s)) return 'Neutral'
  return ''
}

export function sparkRowsFromRecord(v) {
  // Multi-source merge: ap (actionReview) is most recent and wins.
  // sparkSupplement takes priority over base plugs per spark-status.js freeze behavior.
  // sf: summary-format fallback — spark.statuses from sparkSummary() on summary rows
  // (rankings.js attaches spark.statuses when full plugs are not in the summary row).
  const sf = (v && v.spark && v.spark.statuses) || {}
  const bp = (v && v.plugs) || {}
  const sp = (v && v.sparkSupplement && v.sparkSupplement.plugs) || {}
  const ap = (v && v.actionReview && v.actionReview.plugs) || {}
  const src = { ...sf, ...bp, ...sp, ...ap }
  return _ADAPTER_CODES.map(code => {
    const item = src[code]
    const status = _normStatus(Array.isArray(item) ? item[0] : item)
    return { code, status }
  })
}
