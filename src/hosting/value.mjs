import {computeValue,valueVersion} from '../domain/intelligence/value.mjs'
import {valuePage} from '../ui/value-page.mjs'

export async function serveValue(request,db){
 const symbol=new URL(request.url).pathname.slice(7)
 if(request.method!=='GET')return new Response(null,{status:405})
 const all=symbol==='summary'
 if(!all&&!/^[A-Z0-9]{1,24}$/.test(symbol))return new Response('Unknown company',{status:404})
 const sql='SELECT ticker, as_of, period_end, inputs FROM value_snapshots WHERE model=? AND as_of=(SELECT MAX(as_of) FROM value_snapshots WHERE model=?)'+(all?'':' AND ticker=?')
 const {results}=await db.prepare(sql).bind(valueVersion,valueVersion,...(all?[]:[symbol])).all()
 const summary=Object.create(null)
 const headers={'Cache-Control':'private, no-store'}
 for(const r of results){
  let m
  try{
   const x=JSON.parse(r.inputs)
   if(x.ticker===r.ticker)m=computeValue(x)
  }catch{continue}
  if(!m)continue
  if(!all)return new Response(valuePage(m,r.as_of,r.period_end),{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"}})
  summary[r.ticker]={label:m.label,date:r.as_of,gap:Number((m.gap*100).toFixed(2)),bank:m.bank}
 }
 return all?Response.json(summary,{headers}):new Response('No matching valuation snapshot',{status:404,headers})
}
