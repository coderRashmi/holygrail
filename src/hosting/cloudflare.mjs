import {portfolioRequest} from './portfolios.mjs'
import {fireFetch} from './fire.mjs'
import {researchPage} from './research-page.mjs'
import {actionAudit} from './action-audit.mjs'
import {actionReview} from './action-review.mjs'
// Independent external hosting entrypoint. Managed Site auth/R2 remain unchanged.
import app from '../../worker/index.js'
import {createD1ObjectStore} from '../server/storage/d1-object-store.mjs'
import {authorize,privateResponse} from './auth/github.mjs'
import {connectorMcp,CONNECTOR_PATH} from './mcp/connector.mjs'

export function createExternalWorker(application=app,providerFetch=fetch) {
 return {async fetch(request,env) {
  if(new URL(request.url).pathname===CONNECTOR_PATH)return connectorMcp(request,env,application)
  const denial=await authorize(request,env,providerFetch)
  if(denial)return denial
  if(request.method==='GET'&&['/action-review','/research-review'].includes(new URL(request.url).pathname))
   return privateResponse(new URL(request.url).pathname==='/action-review'?actionReview:researchPage,200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"})
  if(request.method==='GET'&&new URL(request.url).pathname==='/action-audit'){
   try{
    const result=await actionAudit(createD1ObjectStore(env.DB),new URL(request.url).searchParams.get('company'))
    return privateResponse(JSON.stringify(result),200,{'Content-Type':'application/json'})
   }catch{return privateResponse('Audit unavailable',400)}
  }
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
   if(new URL(request.url).pathname==='/core/portfolios'){
    const reply=await portfolioRequest(request,createD1ObjectStore(env.DB),env.OWNER_GITHUB_ID)
    return privateResponse(reply.body,reply.status,reply.headers)
   }
   const result=await fireFetch(application,guarded,{BUCKET:createD1ObjectStore(env.DB),stagingActionAliases:true},env.DB)
   return privateResponse(result.body,result.status,result.headers)
  }catch{return privateResponse('Staging storage is temporarily unavailable.',503)}
 }}
}
export default createExternalWorker()
