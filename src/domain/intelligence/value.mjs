export const valueVersion='VALUE-EQ-1'
export function computeValue(x){
 const ok=Number.isFinite,valid=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(ok)
 if(!x||![x.price,x.ttm,x.book,x.roe].every(n=>ok(n)&&n>0)||!valid(x.sales,4)||x.sales.some(v=>v<=0)||!valid(x.payout,3)||!Array.isArray(x.eps)||x.eps.length!==4||x.eps.some(v=>v!==null&&!ok(v))||!/^[A-Z0-9]{1,24}$/.test(x.ticker)||!/^https:\/\/www\.screener\.in\/company\/[A-Za-z0-9%&/-]+$/.test(x.source))return null
 const bank=['FEDERALBNK','ICICIBANK','KOTAKBANK'].includes(x.ticker)
 const special=['BSE','NSE','MCX','TVSMOTOR'].includes(x.ticker)
 const median=a=>{const b=a.filter(ok).sort((a,b)=>a-b);return (b[Math.floor((b.length-1)/2)]+b[Math.floor(b.length/2)])/2}
 const clip=(x,l,h)=>Math.min(h,Math.max(l,x))
 const sum=a=>a.reduce((s,y)=>s+y,0)
 if(!bank&&!special&&(!valid(x.fcf,3)||!valid(x.profit,3)||sum(x.profit)<=0))return null
 const cagr=a=>a[0]>0&&a[3]>0?Math.cbrt(a[3]/a[0])-1:null
 const sales=cagr(x.sales),earn=cagr(x.eps),payout=clip(median(x.payout)/100,0,1)
 const conversion=bank||special?null:sum(x.fcf)/sum(x.profit)
 const cashRatio=clip(conversion??payout,0,1)
 const funded=x.roe/100*(1-payout),bookGrowth=clip(funded,.05,.12)
 const base=bank?(x.roe/100+x.ttm/x.book)/2:clip(median([sales,earn,funded]),0,.25)
 const k=.12,terminal=.05,mature=.15
 const solve=(fn,target,lo,hi,increasing=true)=>{
  if((fn(lo)-target)*(fn(hi)-target)>0)return null
  for(let j=0;j<60;j++){
   const mid=(lo+hi)/2
   if((fn(mid)<target)===increasing)lo=mid
   else hi=mid
  }
  return (lo+hi)/2
 }
 function project(rate,cost=k,full=true){
  const flows=[]
  let anchor=bank?x.book:x.ttm
  for(let i=1;i<=10;i++){
   if(!bank)anchor*=1+rate
   flows.push(anchor*(bank?rate-bookGrowth:cashRatio))
   if(bank)anchor*=1+bookGrowth
  }
  const pv=(arr,r)=>sum(arr.map((v,i)=>v/(1+r)**(i+1)))
  const tv=anchor*(bank?mature-terminal:(1+terminal)*(1-terminal/mature))/(cost-terminal)
  const terminalPV=tv/(1+cost)**10,fair=pv(flows,cost)+terminalPV
  if(!full)return {fair}
  const exit=pv(flows.slice(5),cost)+tv/(1+cost)**5
  const value5=r=>pv(flows.slice(0,5),r)+exit/(1+r)**5
  return {rate,fair,tv,terminalPV,flows,exit,irr:solve(value5,x.price,-.99,10,false),target:value5(.26)}
 }
 const reverse=cost=>solve(g=>project(g,cost,false).fair,x.price,bank?bookGrowth:-.5,1.5)
 const implied=reverse(k)
 if(!ok(implied))return null
 const gap=base-implied,step=bank ? .03 : .05
 const scenarios=[Math.max(bank?bookGrowth:-.5,base-step),base,base+step].map(r=>project(r))
 const mid=scenarios[1]
 const label=gap>=.05&&mid.fair>=x.price?'VALUE':gap<=-.05?'PREMIUM':'GARP'
 const sensitivity=[.10,.12,.14].map(cost=>({cost,implied:reverse(cost),fair:project(base,cost,false).fair}))
 return {x,bank,special,label,base,implied,gap,k,bookGrowth,sales,earn,payout,funded,cashRatio,conversion,scenarios,mid,sensitivity}
}