// Staging-only enhancement, isolated from the managed Site bundle.
export const fireWinnerUI = `<style>
.winnerPage #cards .winGrid{--cols:52px 140px 72px 96px 96px 96px 180px 60px 48px 90px 90px 90px 90px}
.winnerPage #cards .winGrid .quarterBand{grid-column:span 5}
.winnerPage #cards .winGrid .tableHead,.winnerPage #cards .winGrid table.compact{min-width:1200px}
.winGrid .firePilot{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:10px 15px;background:#eaf4fa;color:#234765;border-bottom:1px solid #c9dfea;font-size:14px}
.winGrid .firePilot a{font-weight:700;color:#075e75;text-decoration:underline}
.winGrid .firePilot small{font-size:13px}
#tiles .firePair{display:grid;grid-template-rows:1fr 1fr;gap:6px;min-width:0}
#companyPage.pilot #tiles .firePair>.ptile{display:flex;flex-direction:row;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:3px;padding:8px 11px;grid-column:auto;grid-row:auto;border-radius:12px;text-decoration:none;font-size:14px}
#companyPage.pilot #tiles .firePair .ptile>b{font-size:19px;letter-spacing:-.4px}
#companyPage.pilot #tiles .firePair .ptile small{font-size:12px}
#companyPage.pilot #tiles .firePair a.ptile{background:#edf8f7;color:#105d57;border-color:#b3d9d4}
#companyPage.pilot #tiles .firePair a.ptile:hover{border-color:#105d57}
#companyPage.pilot #tiles .firePair .ptile>span{font-size:14px}
#cards a.fireDot,.winGrid .firePilot a.fireDot{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border:0;padding:0;font:700 20px/1 Arial;text-decoration:none;border-radius:50%;vertical-align:middle}
#cards a.fireDot:hover{background:#d4e9ef}
#cards .winGrid .firePilot{gap:6px}
@media(max-width:570px){#tiles .firePair{grid-column:1/-1}}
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
 function pilotLink(tile=false){
  const link=document.createElement('a')
  const state=snapshot?.state||'Unverified'
  const rated=Number.isFinite(snapshot?.total)&&order[state]!=null
  link.href='/fire/TVSMOTOR'
  link.title='TVS Motor FIRE · '+state+(rated?' · '+snapshot.total+'/100':'')+' · View analysis'
  link.setAttribute('aria-label',link.title)
  const dot=document.createElement('b')
  dot.textContent=rated?'●':'○'
  dot.style.color=rated?['#08724a','#ad5100','#bc2730'][order[state]]:'#546b83'
  link.className=tile?'ptile':'fireDot'
  if(tile){
   link.innerHTML='<span>FIRE ↗</span><small></small>'
   link.lastChild.textContent=rated?snapshot.total+' / 100':state
   link.firstChild.prepend(dot,' ')
  }else link.append(dot)
  return link
 }
 function companyFire(){
  const rank=document.querySelector('#tiles > button.ptile[onclick="choose(3)"]')
  if(!rank)return
  const pair=document.createElement('div')
  pair.className='firePair'
  rank.replaceWith(pair)
  pair.append(rank)
  if(String(a?.ticker||query).toUpperCase()==='TVSMOTOR')pair.append(pilotLink(true))
  else{
   const empty=document.createElement('div')
   empty.className='ptile'
   empty.innerHTML='<span>FIRE</span><small>Unverified</small>'
   pair.append(empty)
  }
 }
 if(typeof pilotDisplay==='function'){
  const displayPilot=pilotDisplay
  pilotDisplay=function(...args){displayPilot(...args);companyFire()}
  companyFire()
 }
 function sectorFire(){
  for(const rank of document.querySelectorAll('#cards td a[href*="company=TVSMOTOR"][href*="view=business"]')){
   if(new URL(rank.href).searchParams.get('company')!=='TVSMOTOR'||rank.parentElement.querySelector('.fireDot'))continue
   rank.after(pilotLink())
  }
 }
 if(!start){
  const root=document.getElementById('cards')
  if(root){
   new MutationObserver(()=>{if(!root.querySelector('.winGrid'))sectorFire()}).observe(root,{childList:true,subtree:true})
   sectorFire()
  }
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
   if(row.cells[1].querySelector('a')?.textContent.trim()==='TVSMOTOR')cell.append(pilotLink())
   else {cell.textContent='—';cell.title='No FIRE assessment'}
  }
  if(!buildGrowthPortfolio().some(r=>r.ticker==='TVSMOTOR')){
   const strip=document.createElement('div')
   strip.className='firePilot'
   strip.innerHTML='<a href="/?company=TVSMOTOR&amp;from=winner">TVSMOTOR</a><strong>FIRE</strong><small>Outside ranked winners</small>'
   strip.querySelector('strong').after(pilotLink())
   grid.querySelector('header').after(strip)
  }
 }
 fetch('/fire/TVSMOTOR/summary',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{
  snapshot=data
  const tile=document.querySelector('#tiles .firePair a')
  if(tile)tile.replaceWith(pilotLink(true))
  for(const dot of document.querySelectorAll('#cards .fireDot'))dot.replaceWith(pilotLink())
  if(document.querySelector('#cards .winGrid'))showRanks()
 }).catch(()=>{})
})()
</script>`
