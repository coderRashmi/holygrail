// FIRE business engine. Snapshot inputs and output are versioned together.
export const gearModel='FIRE-GEAR-1'
export const reverseLabels=['Material investment','Ramp-up complete','Throughput failure','Inadequate economic return','Four or more post-ramp quarters','Loss attributable to expansion']
export const milestoneLabels=['Healthy existing returns','On schedule','CWIP capitalised','Output increasing','Profits increasing']
const finiteGear=Number.isFinite
const ratioGear=(n,d)=>finiteGear(n)&&finiteGear(d)&&d>0?n/d:null
const diffGear=(a,b)=>finiteGear(a)&&finiteGear(b)?a-b:null
const pctGear=(n,d)=>ratioGear(n,d)===null?null:100*n/d
export function gearBand(v){
 return !finiteGear(v)?null:1+[10,15,20,30].filter(x=>v>=x).length
}
export function gearLevel(scores){
 if(scores.length!==3||scores.some(n=>!Number.isInteger(n)||n<1||n>5))return {total:null,base:'N'}
 const total=scores.reduce((s,n)=>s+n,0),floor=Math.min(...scores)
 return {total,base:'G'+Math.min(1+[6,9,11,13].filter(n=>total>=n).length,floor<3?3:floor<4?4:5)}
}
export function gearQuarter(period){
 const date=new Date(period+'T00:00:00Z')
 return date.getUTCFullYear()*4+Math.floor(date.getUTCMonth()/3)
}
export function gearCompute(x){
 const bank=x.lens==='bank', lag=x.lag??1
 const rows=(x.annual||[]).map((v,j)=>{
  let profit,capital,sales=null,wip=null
  if(bank){
   profit=v[0]
   capital=v.slice(1,3).every(finiteGear)?v[1]+v[2]:null
  }else{
   const [s,op,da,tax,fa,cw,,inv,ar,ap]=v
   sales=s
   wip=cw
   profit=[op,da,tax].every(finiteGear)?(op-da)*(1-tax/100):null
   capital=[fa,cw,inv,ar,ap].every(finiteGear)?fa+cw+inv+ar-ap:null
  }
  return {v,year:x.fy+j+1-x.annual.length,profit,capital,sales,wip,active:diffGear(capital,wip)}
 })
 for(let j=1;j<rows.length;j++){
  const a=rows[j],b=rows[j-1]
  const avg=k=>[a[k],b[k]].every(finiteGear)?(a[k]+b[k])/2:null
  a.avg=avg('capital')
  a.ret=pctGear(a.profit,a.avg)
  a.operating=pctGear(a.profit,avg('active'))
  a.margin=pctGear(a.profit,a.sales)
  a.turn=ratioGear(a.sales,a.avg)
  a.good=[a.profit,b.profit,a.ret,b.ret].every(finiteGear)?a.profit>b.profit&&a.ret>=b.ret:null
 }
 const end=rows.at(-1)||{},start=rows.at(-4)||{},open=rows.at(-4-lag)||{},close=rows.at(-1-lag)||{}
 const dp=diffGear(end.profit,start.profit),ds=diffGear(end.sales,start.sales),dk=diffGear(close.capital,open.capital)
 const usable=open.capital>0&&dk>open.capital*.05
 const roiic=usable?pctGear(dp,dk):null
 const recent=rows.slice(-3)
 const years=recent.length===3&&recent.every(a=>typeof a.good==='boolean')?recent.filter(a=>a.good).length:null
 const trend=years===null?null:years?years+2:end.profit<start.profit&&end.ret<start.ret?1:2
 const evidenced=a=>a&&typeof a.pass==='boolean'&&a.note?.trim()&&/^https:\/\//.test(a.source)
 const milestones=x.lens==='industrial'&&milestoneLabels.every((_,j)=>evidenced(x.milestones?.[j]))
 const f=milestones?Math.max(1,x.milestones.slice(0,5).filter(a=>a.pass).length):trend
 const scores=[gearBand(end.ret),gearBand(roiic),f]
 const {base,total}=gearLevel(scores)
 const reverse=total!==null&&Number.isInteger(x.postRampQuarters)&&x.postRampQuarters>=4&&reverseLabels.every((_,j)=>evidenced(x.reverse?.[j])&&x.reverse[j].pass)
 const gear=reverse?'R':base
 const issue=roiic!==null?'':!finiteGear(dk)||!finiteGear(dp)||!(open.capital>0)?'Missing comparable opening capital or earnings.':dk<=0?'Capital fell or was flat. Incremental return is undefined.':'Capital grew by 5% or less. Too small for reliable incremental returns.'
 const reason=reverse?x.reverse[5].note:issue||(total===null?'Insufficient comparable return history.':(milestones?'Deployment evidence scored.':years+' of 3 productive years.')+' '+(bank?'Incremental ROE':'Incremental ROIC')+' '+roiic.toFixed(1)+'%.')
 const unit=q=>q?.[0]>0&&finiteGear(q[2])?q[2]*1e7/q[0]:null
 return {rows,lag,years,dp,ds,dk,roiic,throughput:usable?ratioGear(ds,dk):null,margin:pctGear(dp,ds),scores,total,base,gear,reason,reverse,milestones,units:[unit(x.prev),unit(x.now)]}
}
export function gearSeries(history){
 return history.map((x,j)=>{
  const m=gearCompute(x),p=history[j+1]
  const match=p&&gearQuarter(x.period)-gearQuarter(p.period)===1&&x.basis===p.basis&&x.lens===p.lens&&x.lag===p.lag&&!!x.windowEnd===!!p.windowEnd
  const prior=match?gearCompute(p):null
  const comparable=prior&&prior.milestones===m.milestones
  const move=comparable?prior.gear+' → '+m.gear:p?'No comparable prior quarter':'Baseline'
  const changes=comparable?m.scores.flatMap((v,k)=>v===prior.scores[k]?[]:[['R','I','F'][k]+' '+(prior.scores[k]??'–')+' → '+(v??'–')]):[]
  const reason=[...changes,x.comment,m.reason].filter(Boolean).join(' · ')
  return {x,...m,move,reason}
 })
}
