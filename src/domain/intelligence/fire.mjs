// FIRE pilot. UE01-v1.1: standalone manufacturer scenarios, separate from IPR.
// All rates in percent, spreads in percentage points, currency in INR.
export function fireStatus(scores) {
 if (scores.length !== 4 || scores.some(x=>!Number.isFinite(x)||x<0||x>25))
  return {total:null,state:'Unverified'}
 const total=scores.reduce((a,b)=>a+b,0)
 return {total,state:total<50?'Off':total>=65 && Math.min(...scores)>=10?'Ignited':'Warming up'}
}


// FY22–26 fields: sales, operating EBITDA, D&A, effective tax %, fixed assets,
// CWIP, cash conversion days, inventory, receivables, trade payables (₹ crore).
export function fireCompute(input){
 const {annual,now,prev,volume,eps,price}=input
 const ok=Number.isFinite
 const ratio=(a,b)=>ok(a)&&ok(b)&&b>0?a/b:NaN
 const change=(a,b)=>100*(ratio(a,b)-1)
 const [fy,h1,oldH1,capacity]=volume
 const hist=annual.map(([sales,op,da,tax,fa,wip,days,inventory,ar,ap])=>{
  const nopat=[op,da,tax].every(ok)?(op-da)*(1-tax/100):NaN
  const gross=[fa,wip,inventory,ar].every(ok)?fa+wip+inventory+ar:NaN
  return {nopat,gross,ic:ok(ap)?gross-ap:NaN,margin:100*ratio(nopat,sales),days,sales}
 })
 for(let j=1;j<hist.length;j++){
  const h=hist[j],avg=(h.ic+hist[j-1].ic)/2
  h.turn=ratio(h.sales,avg)
  h.roic=h.margin*h.turn
 }
 const [a,b,c,d,e]=hist
 const delta=e.nopat-b.nopat,capital=d.ic-a.ic
 const roiic=100*ratio(delta,capital)
 const grossReturn=100*ratio(delta,d.gross-a.gross)
 const reinvest=100*ratio(capital,b.nopat+c.nopat+d.nopat)
 const implied=roiic*reinvest/100
 const ttm=[fy,h1,oldH1].every(ok)?fy+h1-oldH1:NaN
 const pace=change(h1,oldH1)/200
 const runway=pace>0?Math.max(0,Math.log(ratio(capacity,ttm))/Math.log1p(pace)):NaN
 const units3=ok(capacity)&&capacity>0?Math.min(capacity,ttm*(1+pace)**3):NaN
 const eps3=ok(eps)?eps*ratio(units3,ttm):NaN
 const cagr=(end,start)=>100*(Math.cbrt(ratio(end,start))-1)
 const priceReturn=cagr(eps3*30,price)
 const per=q=>1e7*ratio(q[2],q[0])
 const unitGrowth=change(per(now),per(prev))
 const margin=100*ratio(now[2],now[1])
 const incremental=[now[1],prev[1],now[2],prev[2]].every(ok)?100*ratio(now[2]-prev[2],now[1]-prev[1]):NaN
 const leverage=ratio(incremental,100*ratio(prev[2],prev[1]))
 const metric=(name,value,suffix,limits,points,formula)=>{
  const pts=ok(value)?limits.reduce((n,x,j)=>value>=x?points[j]:n,0):null
  return {name,value,suffix,limits,points,formula,pts,max:points.at(-1)}
 }
 const ten=[4,7,10],five=[2,3,5]
 const rows=[
  [metric('EPS growth scenario',cagr(eps3,eps),'%',[10,15,20],ten,'Three-year CAGR from trailing EPS at constant earnings per unit.'),
   metric('Capacity headroom',runway,' yr',[2,4,6],ten,'Log of planned capacity / trailing volume divided by log of one plus modelled volume growth. This measures supply headroom, not demand duration.'),
   metric('Price return scenario',priceReturn,'%',[10,15,20],five,'Three-year CAGR to modelled EPS × 30. Excludes dividends. 30× is a common stress assumption.')],
  [metric('Incremental ROIC',roiic,'%',[10,15,25],[5,10,15],'FY26 less FY23 NOPAT divided by FY25 less FY22 operating capital. One-year lag.'),
   metric('Implied growth',implied,'%',[8,12,18],ten,'Incremental ROIC × reinvestment. Reinvestment = same lagged capital change / total FY23–25 NOPAT. Historical diagnostic, not an independent forecast.')],
  [metric('FY26 ROIC',e.roic,'%',[10,15,25],ten,'NOPAT margin × turnover using average FY25 and FY26 operating capital.'),
   metric('Margin movement',e.margin-b.margin,' pp',[-1,0,1],five,'FY26 NOPAT margin less FY23.'),
   metric('Turnover movement',e.turn-b.turn,'×',[-0.1,0,0.1],five,'FY26 less FY23 sales / average operating capital.'),
   metric('Cash cycle reduction',ok(b.days)&&ok(e.days)?b.days-e.days:NaN,' d',[-5,0,5],five,'FY23 less FY26 cash conversion days. Longer supplier terms can also reduce the cycle.')],
  [metric('Unit margin proxy',margin,'%',[8,12,18],ten,'Blended standalone EBITDA per unit / revenue per unit. Equals the operating margin.'),
   metric('Profit per unit growth',unitGrowth,'%',[0,5,10,15],[3,5,7,10],'Year-on-year change in blended EBITDA per reported vehicle.'),
   metric('Operating leverage',leverage,'×',[0.75,1,1.25],five,'Year-on-year incremental EBITDA margin / prior quarter a year ago EBITDA margin.')]
 ]
 const scores=rows.map(rs=>rs.some(m=>m.pts===null)?null:rs.reduce((n,m)=>n+m.pts,0))
 return {input,hist,rows,scores,capital,roiic,grossReturn,reinvest,implied,ttm,pace,runway,units3,eps3,priceReturn,unitGrowth,incremental,leverage,...fireStatus(scores)}
}
