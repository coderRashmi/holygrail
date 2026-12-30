import {gearIcons,gearLabels,gearLegend} from './gear-icons.mjs'
// Staging-only enhancement, isolated from the managed Site bundle.
export const fireWinnerUI = `<style>
.winnerPage #cards .winGrid{--cols:52px 140px 72px 96px 96px 96px 180px 60px 48px 90px 90px 90px 90px}
.winnerPage #cards .winGrid .quarterBand{grid-column:span 5}
.winnerPage #cards .winGrid .tableHead,.winnerPage #cards .winGrid table.compact{min-width:1200px}
.winGrid .firePilot{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:10px 15px;background:#eaf4fa;color:#234765;border-bottom:1px solid #c9dfea;font-size:14px}
.winGrid .firePilot small{font-size:13px}
#tiles .firePair{display:grid;grid-template-rows:1fr 1fr;gap:6px;min-width:0}
#companyPage.pilot #tiles .firePair>.ptile{display:flex;flex-direction:row;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:3px;padding:8px 11px;grid-column:auto;grid-row:auto;border-radius:12px;text-decoration:none;font-size:14px}
#companyPage.pilot #tiles .firePair .ptile>b{font-size:19px;letter-spacing:-.4px}
#companyPage.pilot #tiles .firePair .ptile small{font-size:12px}
#companyPage.pilot #tiles .firePair a.ptile{background:#edf8f7;color:#105d57;border-color:#b3d9d4}
#companyPage.pilot #tiles .firePair a.ptile:hover{border-color:#105d57}
#companyPage.pilot #tiles .firePair .ptile>span{font-size:14px}
#cards .fireDot{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border:0;padding:0;font:700 20px/1 Arial;text-decoration:none;border-radius:50%;vertical-align:middle}
#cards a.fireDot:hover{background:#d4e9ef}
#cards .winGrid .firePilot{gap:6px}
@media(max-width:570px){#tiles .firePair{grid-column:1/-1}}
</style>
<script>
;(()=>{
 if(typeof renderWinners!=='function'||typeof applyWinnerSort!=='function')return
 const render=renderWinners,sort=applyWinnerSort
 let snapshots={}
 const icons=${JSON.stringify(gearIcons)},labels=${JSON.stringify(gearLabels)},legend=${JSON.stringify(gearLegend)}
 const canon=t=>t==='GVT&D'?'GVTD':t
 const assessed=t=>Object.hasOwn(snapshots,canon(t))
 const order={G5:0,G4:1,G3:2,G2:3,G1:4,R:5}
 const rank=row=>order[snapshots[canon(row.ticker)]?.gear]
 applyWinnerSort=function(rows,options){
  if(options.col!=='fire')return sort(rows,options)
  return rows.slice().sort((a,b)=>{
   const x=rank(a),y=rank(b)
   if(x===y)return (a.ipr??Infinity)-(b.ipr??Infinity)
   if(x==null||y==null)return x==null?1:-1
   return (x-y)*(options.dir==='asc'?1:-1)
  })
 }
 function pilotLink(ticker,tile=false,interactive=false){
  ticker=canon(ticker)
  const row=snapshots[ticker]
  const snapshot=Object.hasOwn(icons,row?.gear)&&Array.isArray(row.scores)&&row.scores.length===3&&(row.total===null||Number.isInteger(row.total)&&row.total>=3&&row.total<=15)?row:null
  const link=document.createElement(tile||interactive?'a':'span')
  link.dataset.ticker=ticker
  const gear=snapshot?.gear||'N'
  if(tile||interactive)link.href='/fire/'+ticker
  link.title=[ticker+' FIRE',gear,labels[gear],snapshot?.total!=null?snapshot.total+'/15':'',snapshot?.move,snapshot?.reason].filter(Boolean).join(' · ')
  link.setAttribute('aria-label',link.title)
  link.dataset.gear=gear
  link.className=tile?'ptile':'fireDot'
  link.innerHTML=icons[gear]
  if(tile){
   const description=document.createElement('span')
   description.textContent='FIRE ↗ '+gear+(snapshot?.total!=null?' · '+snapshot.total+'/15':'')
   const note=document.createElement('small')
   note.style.cssText='display:block;white-space:normal;line-height:1.35;overflow-wrap:anywhere'
   note.textContent=snapshot?.move==='Baseline'?'Baseline':[snapshot?.move,snapshot?.reason].filter(Boolean).join(' · ')
   description.append(note)
   link.style.cssText='height:auto;white-space:normal;gap:6px'
   link.firstChild.style.flexShrink='0'
   link.append(description)
  }
  return link
 }
 function companyFire(){
  const rank=document.querySelector('#tiles > button.ptile[onclick="choose(3)"]')
  if(!rank)return
  const pair=document.createElement('div')
  pair.className='firePair'
  rank.replaceWith(pair)
  pair.append(rank)
  const ticker=String(a?.ticker||query).toUpperCase()
  if(assessed(ticker))pair.append(pilotLink(ticker,true))
  else{
   const empty=document.createElement('div')
   empty.className='ptile'
   empty.dataset.ticker=ticker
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
  for(const rank of document.querySelectorAll('#cards td a[href*="company="][href*="view=business"]')){
   const ticker=new URL(rank.href).searchParams.get('company')
   if(!assessed(ticker)||rank.closest('.winGrid')||rank.parentElement.querySelector('.fireDot'))continue
   rank.after(pilotLink(ticker,false,true))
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
  grid.insertAdjacentHTML('afterbegin',legend)
  for(const row of grid.querySelectorAll('table.compact tbody tr')){
   if(row.cells.length===1){row.cells[0].colSpan=13;continue}
   if(row.cells.length!==12)continue
   const cell=row.insertCell(7)
   cell.dataset.label='FIRE'
   const ticker=row.cells[1].querySelector('a')?.textContent.trim()
   cell.append(pilotLink(ticker))

  }

 }
 fetch('/fire/summary?model=FIRE-GEAR-1',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{
  snapshots=data||{}
  const tile=document.querySelector('#tiles .firePair [data-ticker]')
  if(tile&&assessed(tile.dataset.ticker))tile.replaceWith(pilotLink(tile.dataset.ticker,true))
  for(const dot of document.querySelectorAll('#cards .fireDot'))dot.replaceWith(pilotLink(dot.dataset.ticker,false,dot.tagName==='A'))
  if(document.querySelector('#cards .winGrid'))showRanks()
  else if(!start)sectorFire()
 }).catch(()=>{})
})()
</script>`

