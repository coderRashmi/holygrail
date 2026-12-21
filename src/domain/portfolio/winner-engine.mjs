// Pure portfolio selection; locked decisions are provided by the caller.
export function selectWinners(rows,{capOf,snapshot,sectors,selectionLock=null,lockedRows}){
 const ranked=[]
 for(const r of rows){
  const counts=r.spark?.counts,cap=capOf(r)
  if(!r.complete||r.pending||snapshot(r)?.stage!=='S2'||!['Large','Mid','Small'].includes(cap)||!sectors[r.sector]||!r.bucket||counts?.length!==3||!counts.every(Number.isInteger)||counts.reduce((a,b)=>a+b,0)+r.spark.neutral!==21||![r.score?.[0],r.score?.[1],r.businessRank].every(Number.isFinite))continue
  const parts=[3.5*r.score[1],3*r.score[0],20*r.businessRank/610,Math.min(15,Math.max(0,2.5*counts[0]-3.75*counts[1]))]
  ranked.push({...r,cap,parts,points:parts.reduce((a,b)=>a+b,0)})
 }
 ranked.sort((a,b)=>b.points-a.points||b.score[1]-a.score[1]||a.ticker.localeCompare(b.ticker))
 ranked.forEach((r,i)=>r.overall=i+1)
 if(selectionLock){
  const fixed=lockedRows(selectionLock.ranked,ranked).map(r=>({...r,overall:selectionLock.ranked.indexOf(r.ticker)+1}))
  return {ranked:fixed,winners:lockedRows(selectionLock.winners,fixed),reserves:fixed.filter(r=>!selectionLock.winners.includes(r.ticker))}
 }
 // For each sector enumerate feasible groups of up to four. Only the
 // best group for each size and cap quota can improve the final total.
 function retain(map,picks){
  const key=[picks.length,...['Mid','Small'].map(c=>Math.min(3,picks.filter(x=>x.cap===c).length))].join('/')
  const sum=picks.reduce((s,x)=>s+x.points,0)
  if(!map.has(key)||sum>map.get(key).sum)map.set(key,{sum,picks})
 }
 let dp=new Map()
 retain(dp,[])
 for(let i=0;i<5;i++){
  const pool=ranked.filter(r=>r.sector===i),groups=new Map()
  function visit(start,picks){
   if(picks.length)retain(groups,picks)
   if(picks.length===4)return
   for(let j=start;j<pool.length;j++){
    if(picks.filter(x=>x.bucket===pool[j].bucket).length<2)visit(j+1,[...picks,pool[j]])
   }
  }
  visit(0,[])
  const next=new Map()
  for(const a of dp.values())for(const b of groups.values())if(a.picks.length+b.picks.length<=14)retain(next,[...a.picks,...b.picks])
  dp=next
 }
 const chosen=new Set(dp.get('14/3/3')?.picks||[])
 return {ranked,winners:ranked.filter(x=>chosen.has(x)),reserves:ranked.filter(x=>!chosen.has(x))}
}
