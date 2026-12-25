// V2 consumes projections only. No selection, execution or storage side effects.
const impactV2=new Set('M2 A3 C1 C2 C3 N1 N2 N3 E1'.split(' '))
const signalsV2=['Potential Growth Inflection','Emerging Opportunity','Growth Execution','Established Growth','Insufficient Momentum','Assessment Pending']
export function weightedSparkV2(statuses){
 if(!statuses||Object.keys(statuses).length!==21)return null
 const counts={Live:0,Watch:0,Adverse:0,Neutral:0},risks=[]
 let live=0,watch=0,adverse=0
 for(const letter of 'MACHINE')for(const n of [1,2,3]){
  const code=letter+n,status=statuses[code],weight=impactV2.has(code)?2:1
  if(typeof status!=='string'||!Object.hasOwn(counts,status))return null
  counts[status]++
  if(status==='Live')live+=weight
  if(status==='Watch')watch+=weight/2
  if(status==='Adverse'){adverse-=weight;risks.push(code)}
 }
 const group=watch>live?(counts.Live>3?0:1):counts.Live>=3?(watch?2:3):4
 return {counts,live,watch,adverse,net:live+watch+adverse,ratio:live?watch/live:null,risks,gis:signalsV2[group]}
}
export function winnerPreviewV2(rows,period){
 const valid=[],monitored=[]
 for(const row of rows){
  const w=weightedSparkV2(row.spark?.statuses)
  const four=row.score?.[0],machine=row.score?.[1],business=row.businessRank
  const bounded=(x,max)=>Number.isFinite(x)&&x>=0&&x<=max
  const pending=!row.complete||row.pending||!row.ticker?.trim()||!w||!row.sectorName||!row.bucket?.trim()||
   !['Large','Mid','Small'].includes(row.cap)||!['S1','S2','S3','S4'].includes(row.stage)||
   !bounded(four,10)||!bounded(machine,10)||!Number.isInteger(business)||!bounded(business,610)||
   !Number.isInteger(row.quarter)||!Number.isInteger(period)||
   ![w.counts.Live,w.counts.Adverse,w.counts.Watch,w.counts.Neutral].every((n,i)=>n===(i===3?row.spark.neutral:row.spark.counts?.[i]))
  if(pending){monitored.push({...row,gis:signalsV2[5],reason:'Incomplete or invalid inputs',points:null});continue}
  const points=machine*3+four*2.5+w.net+business*15/610
  const reason=row.criticalRisk?'Critical risk':row.quarter!==period?'Outside review quarter':row.stage!=='S2'?'Outside Stage 2':''
  valid.push({...row,...w,points,reason,machine,four})
 }
 valid.sort((a,b)=>b.points-a.points||b.watch-a.watch||b.four-a.four||(a.ticker<b.ticker?-1:a.ticker>b.ticker?1:0))
 const pool=[],reserves=[]
 for(const r of valid){
  if(!r.reason&&r.gis===signalsV2[0])pool.push(r)
  else if(!r.reason&&signalsV2.slice(1,3).includes(r.gis))reserves.push(r)
  else monitored.push(r)
 }
 const winners=pool.slice(0,20)
 for(const r of reserves)r.alternatives=winners.filter(x=>x.sector===r.sector&&(x.bucket===r.bucket||!reserves.some(y=>y.sector===x.sector&&y.bucket===x.bucket))).map(x=>{
  const strengths=['machine','four','net','businessRank','watch'].flatMap((k,i)=>r[k]>x[k]?[['MACHINE','Four Cylinders','net catalysts','Business Rank','weighted Watch'][i]+' '+r[k]+' vs '+x[k]]:[])
  return (x.bucket===r.bucket?'Same bucket as ':'Same sector as ')+x.ticker+'. '+(strengths.length?'Higher '+strengths.join(', '):'No lead on the compared measures')+'. Reconsider when '+(r.counts.Live<4?'at least four plugs are Live and ':'')+'weighted Watch exceeds Live and its score beats '+x.points.toFixed(2)+' at review.'
 })
 return {winners,waitlist:pool.slice(20),reserves,monitored}
}
