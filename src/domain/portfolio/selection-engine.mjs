// Pure ranking algorithms: reference lookups are injected by the caller.
export function createRankingEngine({snapshot,capOf}){
function stageNumber(v){return /^S[1-4]$/.test(v)?Number(v[1]):null}
function sortRows(rows,by,asc=false){
 const metric=(r,i)=>r.pending&&!(r.rankOnly&&i===4)&&i!==5&&i!==6?null:i===4?r.businessRank:i===5?stageNumber(snapshot(r)?.stage):i===6?snapshot(r)?.weeks:r.score[i]
 const compare=(a,b,i)=>{
  const x=metric(a,i),y=metric(b,i)
  if(!Number.isFinite(x)||!Number.isFinite(y))return Number(Number.isFinite(y))-Number(Number.isFinite(x))
  return y-x
 }
 const cmp=(a,b)=>compare(a,b,by)||compare(a,b,4)||compare(a,b,1)||compare(a,b,0)||compare(a,b,3)
 let rank=0
 const sorted=[...rows].sort((a,b)=>cmp(a,b)||a.company.localeCompare(b.company)).map((r,i,list)=>{
  if(!i||cmp(r,list[i-1]))rank=i+1
  return {...r,rank:Number.isFinite(metric(r,by))?rank:null,score:[...r.score.slice(0,4),r.businessRank]}
 })
 return asc?[...sorted.filter(r=>r.rank).reverse(),...sorted.filter(r=>!r.rank)]:sorted
}
// Process one sector at a time. Keep the best score for each reachable set of quotas.
function selectTwenty(rows){
 const candidates=sortRows(rows.filter(r=>!r.pending&&snapshot(r)?.stage==='S2'&&Number.isFinite(r.businessRank)&&['Small','Mid','Large'].includes(capOf(r))),4)
 let dp=new Map([['0',{n:0,s:0,m:0,l:0,k:0,c:0,total:0,list:[]}]])
 function keep(map,x){
  const key=[x.n,x.s,x.m,x.l,x.k,x.c].join('/')
  if(!map.has(key)||map.get(key).total<x.total)map.set(key,x)
 }
 for(let sector=0;sector<5;sector++){
  for(const row of candidates.filter(r=>r.sector===sector)){
   const cap=capOf(row)
   for(const x of [...dp.values()]){
    if(x.n===20)continue
    keep(dp,{n:x.n+1,s:Math.min(5,x.s+(cap==='Small')),m:Math.min(5,x.m+(cap==='Mid')),l:Math.max(x.l,Number(cap==='Large')),k:x.k,c:Math.min(3,x.c+1),total:x.total+row.businessRank,list:[...x.list,row]})
   }
  }
  const next=new Map()
  for(const x of dp.values())if(!x.c||x.c===3)keep(next,{...x,k:x.k+Number(x.c>0),c:0})
  dp=next
 }
 const best=[...dp.values()].filter(x=>x.n===20&&x.s===5&&x.m===5&&x.l&&x.k>=4).sort((a,b)=>b.total-a.total||b.k-a.k)[0]
 return best?.list||[]
}
function rollingTwenty(rows){
 const eligible=rows.filter(r=>{
  const v=snapshot(r)
  return (!r.pending||r.rankOnly)&&v?.stage==='S2'&&v.checked&&Number.isInteger(v.weeks)&&v.weeks>=0&&
   ['Small','Mid','Large'].includes(capOf(r))&&r.sector>=0&&r.sector<5&&
   (r.rankOnly?Number.isFinite(r.businessRank):[r.businessRank,r.score[0],r.score[1],r.score[3]].every(Number.isFinite))
 })
 const balanced=eligible.some(r=>r.rankOnly)?sortRows(eligible,4).slice(0,20):eligible.length>=20?selectTwenty(eligible):[]
 const picks=balanced.length?balanced:sortRows(eligible,4).slice(0,20)
 return {rows:sortRows(picks,4),provisional:!balanced.length}
}

 return {stageNumber,sortRows,selectTwenty,rollingTwenty}
}
