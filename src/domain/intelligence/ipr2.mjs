// Self-contained for the staging client. Membership uses weekly Stage 2 and measured fundamentals.
export function rankFundamentals(rows, snapshots) {
 const points = {G1:6.25,G2:12.5,G3:17.5,G4:21.25,G5:25,R:0}
 const scale = [[4.5,3,1.5],[1.5,3],[3,2,1,0],[3,0,1.5],[1.5,0]]
 const weighted = (n,f) => Number.isFinite(n) && n>=0 && n<=10 ? n*f : null
 const round = x => Math.round((x+1e-9)*100)/100
 const scored = rows.map(row => {
  const ticker = row.ticker==='GVT&D'?'GVTD':row.ticker
  const fire = snapshots?.[ticker]
  const period = /^Q([1-4]) FY ([0-9]{4})$/.exec(row.iprPeriod)
  const q = Number(period?.[1])
  const end = period ? (Number(period[2])-(q===4?0:1))+'-'+['06-30','09-30','12-31','03-31'][q-1] : null
  const matched = !!end && end===fire?.period
  const gear = matched && Object.hasOwn(points,fire.gear) && Array.isArray(fire.scores) &&
   fire.scores.length===3 && fire.scores.every(v=>Number.isInteger(v)&&v>=1&&v<=5) &&
   fire.total===fire.scores.reduce((a,b)=>a+b,0) ? points[fire.gear] : null
  const detail=scale.map((options,i)=>{
   const pick=row.iprChoices?.[i]
   return Number.isInteger(pick) ? options[pick-1]??null : null
  })
  const growth=detail.every(Number.isFinite)?detail.reduce((a,b)=>a+b,0):null
  const parts=[weighted(row.machine,3.5),weighted(row.four,2.5),gear,growth]
  const available=parts.reduce((sum,n)=>sum+(n??0),0)
  const max=parts.reduce((sum,n,i)=>sum+(n==null?0:[35,25,25,15][i]),0)
  const neutral=matched && fire.gear==='N' && max===75
  const score=max===100 || neutral ? round(available) : null
  return {...row,ipr:null,iprScore:score,iprInfo:{parts,detail,available:round(available),max,matched,gear:fire?.gear}}
 })
 // Full-quarter ranks first, then comparable neutral totals, then missing records.
 const tier=r=>r.iprScore===null?2:r.iprInfo.max===100?0:1
 scored.sort((a,b)=>tier(a)-tier(b) || (b.iprScore??-1)-(a.iprScore??-1) ||
  (a.ticker<b.ticker?-1:a.ticker>b.ticker?1:0))
 return scored.map((row,i)=>({...row,ipr:row.iprScore===null?null:i+1}))
}
