// Staging-only enhancement, isolated from the managed Site bundle.
export const fireWinnerUI = `<style>
.winnerPage #cards .winGrid{--cols:52px 140px 72px 96px 96px 96px 180px 60px 48px 90px 90px 90px 90px}
.winnerPage #cards .winGrid .quarterBand{grid-column:span 5}
.winnerPage #cards .winGrid .tableHead,.winnerPage #cards .winGrid table.compact{min-width:1200px}
.winGrid .firePilot{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:10px 15px;background:#eaf4fa;color:#234765;border-bottom:1px solid #c9dfea;font-size:14px}
.winGrid .firePilot a{font-weight:700;color:#075e75;text-decoration:underline}
.winGrid .firePilot small{font-size:13px}
</style>
<script>
;(()=>{
 if(typeof renderWinners!=='function'||typeof applyWinnerSort!=='function')return
 const render=renderWinners,sort=applyWinnerSort
 let snapshot=null
 const order={'Ignited':0,'Warming up':1,'Off':2}
 const rank=row=>row.ticker==='TVSMOTOR'?order[snapshot?.state]:undefined
 applyWinnerSort=function(rows,options){
  if(options.col!=='fire')return sort(rows,options)
  return rows.slice().sort((a,b)=>{
   const x=rank(a),y=rank(b)
   if(x===y)return (a.ipr??Infinity)-(b.ipr??Infinity)
   if(x==null||y==null)return x==null?1:-1
   return (x-y)*(options.dir==='asc'?1:-1)
  })
 }
 function pilotLink(compact){
  const a=document.createElement('a')
  a.href='/fire/TVSMOTOR'
  const status=snapshot?.state||'Unverified'
  a.title='TVS Motor FIRE · '+status
  a.setAttribute('aria-label',a.title)
  a.textContent=(compact?'':'TVSMOTOR · FIRE ')+(snapshot?.total==null?'—':'●')+(compact?'':' '+status+' ↗')
  if(order[status]!=null)a.style.color=['#08724a','#b15400','#bc2730'][order[status]]
  return a
 }
 renderWinners=function(...args){
  render(...args)
  const grid=document.querySelector('#cards .winGrid')
  if(!grid)return
  const head=grid.querySelector('.tableHead'),button=document.createElement('button')
  button.title='Business economics · missing assessments remain unranked'
  button.innerHTML='<strong>FIRE</strong><span class="method">'+(winnerSort.col==='fire'?(winnerSort.dir==='asc'?'↑':'↓'):'↕')+'</span>'
  button.onclick=()=>sortWinner('fire')
  head.insertBefore(button,head.children[11])
  for(const row of grid.querySelectorAll('table.compact tbody tr')){
   if(row.cells.length===1){row.cells[0].colSpan=13;continue}
   if(row.cells.length!==12)continue
   const cell=row.insertCell(7)
   cell.dataset.label='FIRE'
   if(row.cells[1].querySelector('a')?.textContent.trim()==='TVSMOTOR')cell.append(pilotLink(true))
   else {cell.textContent='—';cell.title='No FIRE assessment'}
  }
  if(!buildGrowthPortfolio().some(r=>r.ticker==='TVSMOTOR')){
   const strip=document.createElement('div')
   strip.className='firePilot'
   strip.innerHTML='<small>Research pilot · outside ranked winners</small>'
   strip.prepend(pilotLink(false))
   grid.querySelector('header').after(strip)
  }
 }
 fetch('/fire/TVSMOTOR/summary',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{
  snapshot=data
  if(document.querySelector('#cards .winGrid'))showRanks()
 }).catch(()=>{})
})()
</script>`
