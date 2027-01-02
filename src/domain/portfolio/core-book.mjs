export const plans={P:[2,1.5,1,.5],L:[1,1,1,1,1]}
export const limits={warn:25,slots:30,full:14}
const check=(ok,message)=>{if(!ok)throw Error(message)}
const validTicker=t=>typeof t==='string'&&/^[A-Z0-9&._-]{1,30}$/.test(t)
const amount=n=>Number.isFinite(n)&&n>0&&n<=1e9&&Math.abs(n*100-Math.round(n*100))<.00001
const dateOK=d=>typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
const title=name=>{
 check(typeof name==='string'&&name.trim()&&name.length<=60,'Enter a name up to 60 characters.')
 return name.trim()
}
export function initialBooks(legacy={}){
 const holdings={}
 for(const [ticker,r] of Object.entries(legacy.positions||{})){
  if(r.count>0&&validTicker(ticker))holdings[ticker]={plan:'P',lots:[],legacy:r.count,used:r.used}
 }
 return {version:2,selected:'core',portfolios:[{id:'core',name:"Rashmi’s Core",capital:5000000,holdings,history:[],closed:{}}]}
}
export function balance(h){
 const qty=h.lots.reduce((a,l)=>a+l.qty,0)
 const cost=h.lots.reduce((a,l)=>a+Math.round(l.price*100)*l.qty,0)
 const count=h.legacy||h.lots.reduce((a,l)=>a+l.steps,0)
 const last=h.lots.at(-1)
 return {qty,cost,count,average:qty?cost/100/qty:null,last:last?.last??last?.price??null,date:last?.date,full:count===plans[h.plan].length}
}
export function totals(p){
 const rows=Object.values(p.holdings).map(balance)
 return {slots:rows.length,held:rows.filter(x=>x.count).length,full:rows.filter(x=>x.full).length}
}
export function review(p,ticker,clock,signals,stats=totals(p)){
 const h=p.holdings[ticker],b=balance(h),s=signals[ticker]
 const close=h.closes?.[clock.closed]??s?.close??null
 const result=(action,reason)=>({...b,close,action,reason,plan:h.plan,legacy:!!h.legacy,
  planned:p.capital*(plans[h.plan][b.count]||0)/100,signal:s?.status||null})
 const hold=reason=>result('HOLD',reason)
 if(s?.status==='Exit')return result(b.count?'EXIT':'AVOID',b.count?'Confirm a completed sale to free this slot.':'No holding to sell.')
 if(b.full)return result('HOLD FULL','All tranches completed.')
 if(h.legacy)return result('VERIFY','Enter the opening balance for the imported checks.')
 if(!s||!['Add','Hold'].includes(s.status))return result('VERIFY','No completed monthly reading.')
 if(s.status==='Hold')return hold('Monthly Pulse is blue.')
 if(h.used===clock.cycle||p.closed[ticker]===clock.cycle)return hold('Already recorded this month.')
 if(!clock.open)return hold('Outside days 1–7 IST.')
 if(b.count+1===plans[h.plan].length&&stats.full>=limits.full)return hold('14 fully built positions already.')
 if(!b.count)return result('BUY','First tranche.')
 if(!amount(close))return result('VERIFY','Enter the completed monthly close.')
 if(Math.round(close*100)*b.qty*100<b.cost*105)return hold('Less than 5% above weighted average.')
 if(close<=b.last)return hold('Close must exceed the last buy.')
 return result('ADD','At least 5% above average and above last buy.')
}
export function change(book,input,clock,signals,at){
 const {mode,id,ticker:t}=input
 const p=book.portfolios.find(x=>x.id===id)
 check(p,'Choose a portfolio.')
 if(mode==='select'){book.selected=id;return}
 if(mode==='create'||mode==='settings'){
  const name=title(input.name)
  check(!book.portfolios.some(x=>(mode==='create'||x!==p)&&x.name.normalize().replaceAll('’',"'").toLowerCase()===name.normalize().replaceAll('’',"'").toLowerCase()),'Portfolio name already used.')
  check(amount(input.capital),'Invalid capital.')
  if(mode==='create'){
   const next={id:crypto.randomUUID(),name,capital:input.capital,holdings:{},closed:{},history:[]}
   book.portfolios.push(next);book.selected=next.id
  }else Object.assign(p,{name,capital:input.capital})
  return
 }
 const event={mode,at,cycle:clock.cycle}
 if(mode==='include'){
  check(Array.isArray(input.picks)&&input.picks.length>0&&input.picks.length<=limits.slots,'Choose one or more companies.')
  event.picks=[]
  for(const {ticker,plan} of input.picks){
   check(validTicker(ticker)&&['P','L'].includes(plan),'Choose P or L for every selection.')
   const prior=p.holdings[ticker]
   check(!prior||!balance(prior).count||prior.legacy,'Existing holdings cannot be replaced.')
   check(!prior?.legacy||prior.legacy<plans[plan].length||prior.plan===plan||totals(p).full<limits.full,'Maximum 14 full positions.')
   p.holdings[ticker]={...prior,plan,lots:[]}
   event.picks.push({ticker,plan})
  }
  check(totals(p).slots<=limits.slots,'Maximum 30 active selections. Remove an unused selection first.')
 }else{
  check(validTicker(t)&&Object.hasOwn(p.holdings,t),'Unknown holding.')
  const h=p.holdings[t],r=review(p,t,clock,signals)
  Object.assign(event,{ticker:t,plan:h.plan,action:r.action,month:clock.closed,close:r.close,signal:r.signal})
  if(mode==='close'||mode==='remove'){
   check(input.confirmed===true&&(mode==='close'?r.count>0:r.count===0),'Confirm the correct removal type.')
   if(r.count)p.closed[t]=clock.cycle
   event.archived=h
   delete p.holdings[t]
  }else if(mode==='price'){
   check(amount(input.price),'Invalid closing price.')
   h.closes??={};h.closes[clock.closed]=input.price
   event.price=input.price
  }else if(mode==='undo'){
   check(h.lots.length&&input.confirmed===true,'Confirm correction.')
   event.reversed=h.lots.pop()
   h.used=h.lots.at(-1)?.date.slice(0,7)
  }else{
   const {price,qty,date,last,steps}=input
   check(amount(price)&&Number.isSafeInteger(qty)&&qty>0&&Number.isSafeInteger(Math.round(price*100)*qty+r.cost)&&Math.round(price*100)*qty+r.cost<=Number.MAX_SAFE_INTEGER/105,'Check price and whole share quantity.')
   check(dateOK(date)&&date<=clock.date,'Invalid or future purchase date.')
   let lot
   if(mode==='opening'){
    check(h.lots.length===0&&Number.isInteger(steps)&&steps>=1&&steps<=plans[h.plan].length&&amount(last),'Check opening count and last purchase price.')
    check(steps!==1||last===price,'For T1 the average and last buy must match.')
    lot={steps,price,last,qty,date,opening:true}
    delete h.legacy
   }else{
    check(mode==='purchase'&&['BUY','ADD'].includes(r.action),'This tranche is unavailable. '+r.reason)
    check(date.slice(0,7)===clock.cycle&&date>= (r.date||''),'Use the current execution month.')
    check(!r.last||price>r.last,'Purchase must exceed the last buy.')
    lot={steps:1,price,qty,date}
   }
   h.lots.push(lot);h.used=date.slice(0,7);event.lot=lot
   check(totals(p).full<=limits.full,'Maximum 14 full positions.')
  }
 }
 p.history.push(event)
 book.selected=p.id
}
