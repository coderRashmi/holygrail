import { compareStrength } from '../domain/assessment/financial-strength.mjs'
import { strengthPage, strengthCard } from '../ui/financial-strength.mjs'

// Apply only on authorized read paths. Historical reports, edits and selection
// retain the signed-off evidence. Do not reuse stale inputs after a revision.
export function strengthProjection(v, index, ranking){
 if(v?.weekly?.stage!=='S2'||v.format!=='TTI-V1'||!Array.isArray(v.cylinders))return v
 const ticker=v.research?.ticker||v.ticker
 const x=index.get(ticker)
 if(!x||x.period!==v.period||JSON.stringify(v.cylinders.flatMap(row=>row.slice(0,2)))!==JSON.stringify(x.baseline))return v
 const change=compareStrength(x)
 if(!change)return v
 if(!ranking)return {...v,financialStrength:{...change,input:x,card:strengthCard({...change,input:x})}}
 if(!change.result)return v
 // Encode two subtotals only in the in-memory rankings projection. The existing
 // reducer multiplies these by 3 and 2, then divides by 10. No synthetic
 // ratings are stored or returned in the lookup response.
 const [a,b,c,d,e]=change.result.pts
 const pair=[(a+b+c)*10/3,(d+e)*5]
 return {...v,cylinders:[...v.cylinders.slice(0,3),pair]}
}
export async function strengthRead(app,request,bindings,db){
 const path=new URL(request.url).pathname
 if(request.method!=='GET'||!['/financial-strength','/lookup','/rankings'].includes(path))return app.fetch(request,bindings)
 let results
 try {
  const response=await db.prepare('SELECT ticker,period,inputs FROM financial_strength_v2 WHERE period=? ORDER BY ticker').bind('Q2 FY 2027').all()
  results=response.results
 }catch(error){
  if(path!=='/financial-strength'&&/no such table: (?:main\.)?financial_strength_v2/i.test(String(error)))return app.fetch(request,bindings)
  throw error
 }
 const index=new Map(results.map(({ticker,period,inputs})=>[ticker,{...JSON.parse(inputs),period,ticker}]))
 if(path==='/financial-strength')return new Response(strengthPage([...index.values()].map(input=>({...compareStrength(input),input}))),{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'private,no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"}})
 const bucket=bindings.BUCKET
 const wrap=obj=>obj?{...obj,json:async()=>strengthProjection(await obj.json(),index,path==='/rankings')}:obj
 const store={...bucket,get:async key=>wrap(await bucket.get(key)),getMany:async keys=>{
  const items=await bucket.getMany(keys)
  return new Map([...items].map(([key,obj])=>[key,wrap(obj)]))
 }}
 return app.fetch(request,{...bindings,BUCKET:store})
}
