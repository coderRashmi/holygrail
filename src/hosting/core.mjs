import {action,reviewClock,model,reading} from '../domain/technical/core-monthly.mjs'
const positionKey='core-tranches/owner/v1.json'
const symbol=/^[A-Z0-9&._-]{1,30}$/
const key=clock=>'pulse/owner/'+clock.key+'.json'
const error=(message,status=409)=>Response.json({message},{status})
const conditional=obj=>({onlyIf:obj?{etagMatches:obj.etag}:{etagDoesNotMatch:'*'}})
export async function coreRequest(request,store,now=Date.now(),feed=prices,legacyWrites=false){
 const clock=reviewClock(now)
 const obj=await store.get(positionKey)
 const book=obj?await obj.json():{version:1,positions:{},events:[]}
 const pulse=await store.get(key(clock))
 const doc=pulse?await pulse.json():{model,month:clock.key,signals:{}}
 if(doc.month!==clock.key||doc.model!==(clock.closed<='2026-12'?'pulse-2':model)){
  if(pulse)return error('Unexpected monthly data')
 }
 const state=()=>({clock,revision:obj?.etag??null,positions:book.positions})
 if(request.method==='GET')return Response.json(state())
 if(request.method!=='POST'||request.headers.get('origin')!==new URL(request.url).origin||
    !request.headers.get('content-type')?.startsWith('application/json'))return error('Invalid request',403)
 const text=await request.text()
 if(text.length>1024)return error('Invalid payload',400)
 let input
 try{input=JSON.parse(text)}catch{return error('Invalid JSON',400)}
 if(!input||input.cycle!==clock.cycle)return error('Month changed. Reload.')
 const {ticker,mode,count,revision}=input
 if(typeof ticker!=='string'||!symbol.test(ticker))return error('Invalid ticker',400)
 if(mode==='refresh'){
  if(clock.closed<'2026-12'||(clock.closed==='2026-12'&&!pulse))return error('Recorded history is protected.')
  if(doc.signals[ticker])return Response.json({saved:true})
  const market=input.market
  if(typeof market!=='string'||!/^(NSE|BSE):[A-Z0-9_&.-]{1,32}$/.test(market))return error('No verified mapping',400)
  const [venue,code]=market.split(':')
  const id=code.replaceAll('_','-')
  const candidates=venue==='BSE'?[id+'.BO']:[id+'.NS',id+'.BO']
  const index=await feed('^NSEI').catch(()=>null)
  if(!index)return error('Nifty data unavailable',422)
  for(const quote of candidates){
   try{
    const stock=await feed(quote)
    const exchange=quote.endsWith('.BO')?'BSE':'NSE'
    if(exchange==='BSE'&&(venue!=='BSE'||ticker==='NSE')&&!sameCompany(stock.company,input.company))continue
    const row=reading(stock,index,clock.closed)
    if(Number(row.asOf.slice(-2))<25)continue
    doc.signals[ticker]={...row,source:model,market:exchange+':'+code,computed:new Date(now).toISOString()}
    break
   }catch{ /* Try the next listing using a complete, independent series. */ }
  }
  if(!doc.signals[ticker])return error('No matching listing with complete monthly bars',422)
  const saved=await store.put(key(clock),JSON.stringify(doc),conditional(pulse))
  return saved?Response.json({saved:true}):error('Concurrent refresh. Retry.')
 }
 if(!legacyWrites)return error('Use My Portfolio to edit holdings.')
 if(revision!==(obj?.etag??null))return error('Position changed. Reload before editing.')
 const prior=book.positions[ticker]||{count:0}
 const status=doc.signals[ticker]?.status
 const decision=action(status,prior.count,prior.used===clock.cycle,clock.open)
 if(!Number.isInteger(count)||count<0||count>4)return error('Invalid count',400)
 let used=prior.used
 if(mode==='record'&&count===prior.count+1&&['BUY','ADD'].includes(decision))used=clock.cycle
 else if(mode==='initial'&&!book.positions[ticker]&&count>0){ /* Existing holdings only. */ }
 else if(mode==='correct'&&count===prior.count-1){
  if(prior.used===clock.cycle&&prior.lastMode==='record')used=null
 }else if(mode!=='close'||count!==0||!prior.count)return error('Action unavailable. Refresh the review.')
 const at=new Date(now).toISOString()
 book.positions[ticker]={count,used,lastMode:mode,at}
 book.events.push({ticker,at,cycle:clock.cycle,from:prior.count,count,mode,decision,status,source:doc.model,month:clock.key})
 const saved=await store.put(positionKey,JSON.stringify(book),conditional(obj))
 return saved?Response.json({...state(),revision:saved.etag}):error('Concurrent edit. Reload.')
}
function sameCompany(a,b){
 const clean=x=>typeof x==='string'?x.toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]/g,'').replace(/(limited|ltd)$/,''):''
 return !!clean(a)&&clean(a)===clean(b)
}
async function prices(symbol){
 const url='https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(symbol)+'?range=10y&interval=1d'
 const res=await fetch(url,{signal:AbortSignal.timeout(18000)})
 if(!res.ok)throw Error('Feed unavailable')
 const series=(await res.json()).chart.result[0]
 if(series.meta.symbol!==symbol||series.meta.currency!=='INR')throw Error('Unexpected instrument')
 const bars={},q=series.indicators.quote[0]
 for(const [i,t] of series.timestamp.entries()){
  const date=new Date(t*1000+19800000).toISOString().slice(0,10),m=date.slice(0,7)
  if(q.close[i]==null)continue
  if(![q.high[i],q.low[i],q.close[i]].every(Number.isFinite))throw Error('Incomplete session')
  const bar=bars[m]??={high:-Infinity,low:Infinity}
  bar.high=Math.max(bar.high,q.high[i]);bar.low=Math.min(bar.low,q.low[i])
  bar.date=date;bar.close=Math.round(q.close[i]*100)/100
  bar.high=Math.max(bar.high,bar.close);bar.low=Math.min(bar.low,bar.close)
 }
 Object.defineProperty(bars,'company',{value:series.meta.longName||series.meta.shortName})
 return bars
}
