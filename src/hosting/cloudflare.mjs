// External hosting entrypoint. The managed Site Worker keeps its original auth
// and R2 binding; this one does not trust public request identity headers.
import app from '../../worker/index.js'
import {createD1ObjectStore} from '../server/storage/d1-object-store.mjs'

const reply = (message, status) => new Response(message, {status, headers: {'Cache-Control':'private, no-store'}})
export function createExternalWorker(application = app) {
 return {async fetch(request, env, ctx) {
  const url = new URL(request.url)
  if (!env.ACCESS_AUD || !env.OWNER_EMAIL || !env.STAGING_ORIGIN || !env.DB) return reply('Private staging is not configured.', 503)
  if (url.origin !== env.STAGING_ORIGIN) return reply('Unknown host.', 403)
  // ctx.access is provided by Cloudflare only for Access-authenticated requests.
  const access = ctx?.access
  if (!access || ![access.aud].flat().includes(env.ACCESS_AUD)) return reply('Access required.', 403)
  let identity
  try { identity = await access.getIdentity() } catch { return reply('Access required.', 403) }
  if (typeof identity?.email !== 'string' || identity.email.trim().toLowerCase() !== env.OWNER_EMAIL.trim().toLowerCase()) return reply('Access denied.', 403)
  if (!['GET', 'HEAD', 'POST'].includes(request.method)) return reply('Method not allowed.', 405)
  if (request.method === 'POST' && request.headers.get('origin') !== url.origin) return reply('Same-origin request required.', 403)
  // Until a separate external MCP auth flow is configured, this route is private
  // to authenticated same-origin browser calls. Do not accept bearer shortcuts.
  const headers = new Headers(request.headers)
  headers.delete('oai-authenticated-user-id')
  headers.delete('oai-authenticated-user-email')
  headers.delete('oai-authenticated-user-full-name')
  headers.set('oai-authenticated-user-id', 'owner')
  const guarded = new Request(request, {headers})
  try {
   return await application.fetch(guarded, {BUCKET: createD1ObjectStore(env.DB)})
  } catch {
   return reply('Staging storage is temporarily unavailable.', 503)
  }
 }}
}
export default createExternalWorker()
