// Independent external hosting entrypoint. Managed Site auth/R2 remain unchanged.
import app from '../../worker/index.js'
import {createD1ObjectStore} from '../server/storage/d1-object-store.mjs'
import {authorize,privateResponse} from './auth/github.mjs'
import {migrationImport} from './migration/import.mjs'

export function createExternalWorker(application=app,providerFetch=fetch) {
 return {async fetch(request,env) {
  const denial=await authorize(request,env,providerFetch)
  if(denial)return denial
  const path=new URL(request.url).pathname
  if(['/migration/import','/migration/import/batch','/migration/import/count'].includes(path))return migrationImport(request,env)
  // Browser-supplied identity and bearer headers are never authorization.
  const headers=new Headers(request.headers)
  headers.delete('oai-authenticated-user-id')
  headers.delete('oai-authenticated-user-email')
  headers.delete('oai-authenticated-user-full-name')
  headers.delete('authorization')
  headers.delete('cookie')
  headers.set('oai-authenticated-user-id','owner')
  const guarded=new Request(request,{headers})
  try {
   const result=await application.fetch(guarded,{BUCKET:createD1ObjectStore(env.DB)})
   return privateResponse(result.body,result.status,result.headers)
  }catch{return privateResponse('Staging storage is temporarily unavailable.',503)}
 }}
}
export default createExternalWorker()
