// FIRE pilot. Only independently verified numeric inputs enter point bands.
// All rates in percent, spreads in percentage points, currency in INR.
export function fireStatus(scores) {
 if (scores.length !== 4 || scores.some(x=>!Number.isFinite(x)||x<0||x>25))
  return {total:null,state:'Unverified'}
 const total=scores.reduce((a,b)=>a+b,0)
 return {total,state:total<50?'Off':total>=65 && Math.min(...scores)>=10?'Ignited':'Warming up'}
}

export function fireCompute(inputs) {
 const {current,prior,verified:v={}}=inputs
 const finite=Number.isFinite
 const growth=(a,b)=>finite(a)&&finite(b)&&b>0?100*(a/b-1):null
 const unit=(a,b)=>finite(a)&&finite(b)&&b>0?a*1e7/b:null
 const blended=[current,prior].map(x=>({
  ...x, revenuePerUnit:unit(x.salesCr,x.units), profitPerUnit:unit(x.ebitdaCr,x.units)
 }))
 const changes={}
 for(const k of Object.keys(blended[0])) changes[k]=growth(blended[0][k],blended[1][k])
 // Source-backed forecast, never substitute trailing growth for an estimate.
 const {fy26BasicEps,fy29EstimatedEps}=inputs
 const estimate=[fy26BasicEps,fy29EstimatedEps].every(n=>finite(n)&&n>0)
  ? {base:fy26BasicEps,end:fy29EstimatedEps,cagr:100*(Math.cbrt(fy29EstimatedEps/fy26BasicEps)-1)} : null
 const spread=x=>finite(x)&&finite(v.wacc)?x-v.wacc:null
 const bands=(label,value,suffix,max,limits,points,formula)=>{
  const valid=finite(value)
  const pts=valid?limits.reduce((s,t,i)=>value>=t?points[i]:s,0):null
  return {label,value:valid?value:null,suffix,max,pts,formula,limits,points}
 }
 const ten=[4,7,10],fifteen=[5,10,15],five=[2,3,5]
 const rows=[
  [bands('EPS growth · estimate',estimate?.cagr??v.epsCagr,'%',10,[10,15,20],ten,'Three-year forecast EPS CAGR'),
   bands('Runway',v.years,' yr',10,[2,4,6],ten,'Years to supported volume ceiling'),
   bands('Price return',v.priceCagr,'%',5,[10,15,20],five,'Annualised return to year-three exit price')],
  [bands('Incremental spread',spread(v.roiic),' pp',15,[0.01,5,10],fifteen,'Three-year change in NOPAT ÷ lagged change in invested capital, less WACC'),
   bands('Implied growth',finite(v.roiic)&&finite(v.reinvestment)?v.roiic*v.reinvestment/100:null,'%',10,[8,12,18],ten,'Incremental ROIC × reinvestment rate')],
  [bands('Economic spread',spread(v.roic),' pp',15,[0.01,5,10],fifteen,'NOPAT margin × capital turnover, less WACC'),
   bands('ROIC trend',finite(v.roic)&&finite(v.meanRoic)?v.roic-v.meanRoic:null,' pp',10,[-2,0,3],ten,'Trailing ROIC less prior three-year average')],
  [bands('Peer position',v.peerPercentile,' pctile',10,[25,50,75],ten,'Percentile of matched vehicle EBITDA per unit among comparable peers'),
   bands('Unit profit growth',growth(v.unitProfit,v.priorUnitProfit),'%',10,[0,5,10,15],[3,5,7,10],'Comparable vehicle EBITDA per unit, year on year'),
   bands('Scale benefit',finite(v.fixedUnit)&&v.fixedUnit>=0&&finite(v.prevFixedUnit)&&v.prevFixedUnit>0?100*(1-v.fixedUnit/v.prevFixedUnit):null,'%',5,[0.01,5,10],five,'Reduction in matched fixed operating costs per vehicle')]
 ]
 const scores=rows.map(group=>group.some(x=>x.pts===null)?null:group.reduce((a,x)=>a+x.pts,0))
 return {estimate,blended,changes,rows,scores,...fireStatus(scores)}
}
