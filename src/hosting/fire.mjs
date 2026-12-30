import { strengthRead } from './financial-strength.mjs'
import { strengthUI } from '../ui/financial-strength.mjs'
import {fireCompute} from '../domain/intelligence/fire.mjs'
import {firePage} from '../ui/fire-page.mjs'
import {fireWinnerUI} from '../ui/fire-winner.mjs'

// Called inside the existing staging authorization boundary.
export async function fireFetch(app,request,bindings,db) {
 const path=new URL(request.url).pathname
 const ticker=path.split('/')[2]
 const symbols=['TVSMOTOR','EICHERMOT']
 const all=path==='/fire/summary'
 if(all||symbols.includes(ticker)&&(path==='/fire/'+ticker||path==='/fire/'+ticker+'/summary')){
  if(request.method!=='GET')return new Response(null,{status:405})
  const results={}
  for(const symbol of all?symbols:[ticker]){
   const row=await db.prepare("SELECT inputs FROM fire_snapshots WHERE ticker=? AND period_end=? AND basis='standalone' AND model='UE01-v1.1'")
    .bind(symbol,'2026-09-30').first()
   if(!row)continue
   const model=fireCompute(JSON.parse(row.inputs))
   if(path==='/fire/'+symbol)return new Response(firePage(model,symbol),{headers:{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"}})
   results[symbol]={state:model.state,total:model.total}
  }
  if(!all&&!results[ticker])return new Response('Snapshot unavailable',{status:404})
  return Response.json(all?results:results[ticker],{headers:{'Cache-Control':'no-store'}})
 }
 const response=await strengthRead(app,request,bindings,db)
 if(path!=='/'||request.method!=='GET'||!response.ok||!response.headers.get('content-type')?.includes('text/html'))return response
 const html=await response.text()
 return new Response(html.replace(/<\/html>\s*$/i,()=>fireWinnerUI+strengthUI()+'</html>'),{headers:response.headers})
}
