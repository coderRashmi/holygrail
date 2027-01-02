import {coreRequest} from './core.mjs'
import {coreUI} from '../ui/core-review.mjs'
import {model} from '../domain/technical/core-monthly.mjs'
import {serveValue} from './value.mjs'
import {valueUI} from '../ui/value-winner.mjs'
import {gearModel,gearSeries} from '../domain/intelligence/fire-gears.mjs'
import {gearPage,gearReport} from '../ui/gear-page.mjs'

async function serveGears(db,ticker,report,summary){
 const statement='SELECT ticker,period_end,inputs FROM fire_snapshots WHERE model=?'+(ticker?' AND ticker=?':'')+' ORDER BY period_end DESC'
 const {results}=await db.prepare(statement).bind(gearModel,...(ticker?[ticker]:[])).all()
 if(!results.length)return null
 const latest=results[0].period_end,groups=Object.create(null)
 for(const row of results){
  if(ticker&&row.ticker!==ticker)continue
  if(!ticker&&row.period_end!==latest&&!groups[row.ticker])continue
  ;(groups[row.ticker]??=[]).push(JSON.parse(row.inputs))
 }
 const series=Object.fromEntries(Object.entries(groups).map(([t,h])=>[t,gearSeries(h)]))
 if(ticker&&!Object.hasOwn(series,ticker))return new Response('No FIRE snapshot',{status:404})
 if(report)return fireDocument(gearReport(series))
 if(!summary)return fireDocument(gearPage(series[ticker]))
 const data={}
 for(const [key,[m]] of Object.entries(series)){
  const {gear,total,move,reason,scores}=m
  data[key]={gear,total,move,reason,scores,period:m.x.period}
 }
 return Response.json(ticker?data[ticker]:data,{headers:{'Cache-Control':'private, no-store'}})
}
import { strengthRead } from './financial-strength.mjs'
import { strengthUI } from '../ui/financial-strength.mjs'
import {coveragePage,coverageReport} from '../ui/fire-coverage.mjs'
import {coverageModel,fireCompute} from '../domain/intelligence/fire.mjs'
import {firePage} from '../ui/fire-page.mjs'
import {fireWinnerUI} from '../ui/fire-winner.mjs'

// Called inside the existing staging authorization boundary.
export async function fireFetch(app,request,bindings,db) {
 const path=new URL(request.url).pathname
 if(path==='/core/review'&&bindings.stagingActionAliases)return coreRequest(request,bindings.BUCKET)
 const ticker=path.split('/')[2]
 const symbols=['TVSMOTOR','EICHERMOT']
 const all=path==='/fire/summary'
 const report=path==='/fire/coverage'
 const detail=/^\/fire\/[A-Z0-9]+(?:\/summary)?$/.test(path)&&!symbols.includes(ticker)
 if(request.method==='GET'&&(report||all||/^\/fire\/[A-Z0-9]+(?:\/summary)?$/.test(path))){
  const response=await serveGears(db,report||all?null:ticker,report,all||path.endsWith('/summary'))
  if(response)return response
 }
 const extra={}
 if(all||report||detail){
  if(request.method!=='GET')return new Response(null,{status:405})
  const {results}=await db.prepare("SELECT ticker,inputs FROM fire_snapshots WHERE period_end=? AND model='FIRE-S2-v1'").bind('2026-09-30').all()
  for(const row of results){
   if(detail&&row.ticker!==ticker)continue
   const m=coverageModel(JSON.parse(row.inputs))
   extra[row.ticker]=m
  }
  if(detail){
   const model=extra[ticker]
   if(!model)return new Response('Snapshot unavailable',{status:404})
   if(path.endsWith('/summary'))return Response.json({state:model.state,total:model.total,count:model.count})
   return fireDocument(coveragePage(model))
  }
 }
 if(all||report||symbols.includes(ticker)&&(path==='/fire/'+ticker||path==='/fire/'+ticker+'/summary')){
  if(request.method!=='GET')return new Response(null,{status:405})
  const results={}
  for(const symbol of all||report?symbols:[ticker]){
   const row=await db.prepare("SELECT inputs FROM fire_snapshots WHERE ticker=? AND period_end=? AND basis='standalone' AND model='UE01-v1.1'")
    .bind(symbol,'2026-09-30').first()
   if(!row)continue
   const model=fireCompute(JSON.parse(row.inputs))
   if(path==='/fire/'+symbol)return new Response(firePage(model,symbol),{headers:{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"}})
   results[symbol]={state:model.state,total:model.total}
   if(report)results[symbol].scores=model.scores
  }
  if(report)return fireDocument(coverageReport(extra,results))
  for(const [key,m] of Object.entries(extra))results[key]={state:m.state,total:m.total,count:m.count,scenario:!!m.input.footprint}
  if(!all&&!results[ticker])return new Response('Snapshot unavailable',{status:404})
  return Response.json(all?results:results[ticker],{headers:{'Cache-Control':'no-store'}})
 }
 if(path.startsWith('/value/'))return serveValue(request,db)
 const response=await strengthRead(app,request,bindings,db)
 if(path!=='/'||request.method!=='GET'||!response.ok||!response.headers.get('content-type')?.includes('text/html'))return response
 const publishedPulse={}
 if(bindings.stagingActionAliases){
  const {results}=await db.prepare("SELECT key,body FROM storage_objects WHERE key GLOB ?").bind('pulse/owner/*.json').all()
  for(const record of results){
   const doc=JSON.parse(record.body)
   if(!['pulse-2',model].includes(doc?.model)||!/^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)20\d\d$/.test(doc.month)||record.key!=='pulse/owner/'+doc.month+'.json')continue
   const signals={}
   for(const [ticker,row] of Object.entries(doc.signals||{})){
    if(/^[A-Z0-9&._-]{1,30}$/.test(ticker)&&['Add','Hold','Exit'].includes(row?.status)&&['A','B','C','X','Y','Z'].includes(row.letter)&&typeof row.green==='boolean')signals[ticker]={status:row.status}
   }
   if(Object.keys(signals).length)publishedPulse[doc.month]=signals
  }
 }
 const html=(await response.text()).replace(/<\/html>\s*$/i,()=>'<script>if(typeof monthlySignals!=="undefined")Object.assign(monthlySignals,'+JSON.stringify(publishedPulse)+')</script></html>')
 return new Response(html.replace(/<\/html>\s*$/i,()=>'<script>var __name=function(fn){return fn}</script>'+fireWinnerUI+strengthUI()+valueUI+coreUI+'</html>'),{headers:response.headers})
}

function fireDocument(html){
 return new Response(html,{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'private, no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"}})
}
