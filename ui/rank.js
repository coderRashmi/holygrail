let selectionLock=null
function lockedRows(keys,rows){
 const byTicker=new Map(rows.map(r=>[r.ticker,r]))
 return keys.map(k=>byTicker.get(k)).filter(Boolean)
}
let rankReports={},savedRows=[],loaded=false,rankMsg='',opened=new Map(),rankRequest=0
const sectorIcons=['M3 8h18l-2-5H5L3 8v3q3 3 6 0 3 3 6 0 3 3 6 0V8M5 13v8h14v-8M10 21v-6h4v6','M3 21V4h4v9l7-5v5l7-5v13H3M7 17h1m4 0h1m4 0h1','M9 3h6v6h6v6h-6v6H9v-6H3V9h6z','M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3','M2 9l10-6 10 6H2zm3 3v6m5-6v6m4-6v6m5-6v6M3 21h18']
const qMetrics=[['MACHINE /10',1],['Four Cylinders /10',0],[sparkTitle,3],['Business Rank /610',4]]
let sortKey=4,ascending=false,flat=false
function snapshot(r){return r.weekly||weeklySnapshots[pilotKey(r)]}
function capOf(r){return r.quarterCap||quarterCaps[pilotKey(r)]}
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
function rankState(){
 const [route,group]=String(location.hash||'').slice(1).split('/')
 return {id:Math.max(0,routes.indexOf(route)),only:group==='all'?'all':route!=='consumption'?false:group==='four'?'four':group==='two-wheelers'}
}

function capSummary(rows,superPage=false){
 return ['Large','Mid','Small'].map(c=>c[0]+'C: '+rows.filter(r=>capOf(r)===c).length+(superPage?'/20':'')).join(' | ')
}
function showRanks(){
 const {id,only}=rankState(),by=sortKey,superPage=location.hash==='#super20'
 const searchText=$('lookup').value||''
 const q=nseListingSymbol(searchText)?'NSE':normalize(searchText)
 const cap=$('capFilter').value
 const visible=r=>!cap||capOf(r)===cap
 $('capLabel').hidden=!q&&String(location.hash).startsWith('#rank/')
 const s2=location.hash==='#business'?selectionLock?lockedRows(selectionLock.universe,savedRows):savedRows.filter(r=>snapshot(r)?.stage==='S2'||r.ticker==='FCL'):null
 const top=superPage?selectionLock?{rows:lockedRows(selectionLock.super20,savedRows).map((r,i)=>({...r,rank:i+1})),provisional:false}:rollingTwenty(savedRows.filter(r=>!['FINEORG','NH'].includes(r.ticker)||r.score[3]>=3)):null
 $('sectorTabs').innerHTML=sectors.map((n,i)=>{
  const count=savedRows.filter(r=>r.sector===i&&visible(r)).length
  return '<a href="#'+routes[i]+'" '+(!superPage&&!q&&!/^#(business|rank|weekly)/.test(location.hash)&&id===i?'aria-current="page"':'')+'><svg width="23" height="23" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+sectorIcons[i]+'"/></svg><strong>'+n+'</strong><span>'+(loaded?count+(count===1?' company':' companies'):'…')+'</span></a>'
 }).join('')
 $('rankStatus').textContent=rankMsg
 $('pageTitle').textContent=q?'Search results':only===true?'Two-wheelers':sectors[id]
 $('selection').innerHTML=s2?capSummary(s2):top?capSummary(top.rows,true)+' · <a href="#business">Portfolio Universe</a> <a href="#winner">Winner Portfolio</a>':''
 if(selectionLock&&(s2||top))$('selection').innerHTML+=' · Selection frozen during Spark Plug review'
 $('modes').innerHTML=q||superPage?'':'<a href="#business">Portfolio Universe</a> <a href="#winner">Winner Portfolio</a> <button onclick="setList(false)" aria-pressed="'+!(flat||only)+'">Buckets</button><button onclick="setList(true)" aria-pressed="'+!!(flat||only)+'">Entire sector</button>'
 if(location.hash==='#dhanwantari')return renderDhan(visible,q)
 if(location.hash==='#winner')return renderWinners(visible,q)
 if(q){
  const hits=(s2||top?.rows||savedRows).filter(r=>visible(r)&&(nseListingSymbol(searchText)?r.ticker==='NSE':[r.company,r.ticker,r.symbol].some(v=>normalize(v||'').includes(q))))
  $('cards').innerHTML=hits.map(r=>{
   const name='<b>'+esc(r.company)+'</b><small>'+esc(sectors[r.sector]||'')+' / '+esc(r.bucket||'')+'</small>'
   return r.rankOnly?'<a class=result href="#rank/'+r.ticker+'">'+name+' · '+r.businessRank+' / 610</a>':r.pending?'<div class=result>'+name+'<small>Research pending</small></div>':'<a class=result href="'+companyLink(r)+'">'+name+' →</a>'
  }).join('')||(loaded?'<p>No companies match your search.</p>':'')
  return
 }
 if(String(location.hash).startsWith('#rank/')){
  const ticker=location.hash.slice(6),rec=rankReports[ticker],row=savedRows.find(r=>r.ticker===ticker&&r.rankOnly)
  if(!row&&loaded&&savedRows.some(r=>r.ticker===ticker&&r.format===standard)){location.replace('?company='+encodeURIComponent(ticker)+'&view=business');return}
  $('pageTitle').textContent='Business Rank'
  $('modes').innerHTML='<a href="#business">Portfolio Universe</a> <a href="#winner">Winner Portfolio</a>'
  $('cards').innerHTML=row&&rec?businessPage(null,null,keys=>keys.map(k=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(rec.sources[k])+'">'+esc(k)+'</a>').join(' · '),{...rec,ticker,format:'Business',name:row.company,weekly:{checked:rec.checked}}):loaded?'No ranking available.':''
  return
 }
 if(location.hash==='#business'){
  const rows=s2
  $('pageTitle').textContent='Portfolio Universe ('+rows.length+')'
  $('modes').innerHTML='<a href="#super20">Super 20 →</a> <a href="#winner">Winner Portfolio</a>'
  $('modes').innerHTML+='<button onclick="universeFlat=false;showRanks()" aria-pressed="'+!universeFlat+'">Buckets</button><button onclick="universeFlat=true;showRanks()" aria-pressed="'+universeFlat+'">All companies</button>'
  const display=sortRows(rows,by,ascending).filter(visible)
  if(universeFlat)$('cards').innerHTML=compact(display,by)
  else drawUniverse(display,by)
  return
 }
 if(location.hash==='#weekly'){
  const rows=savedRows.filter(r=>snapshot(r)?.checked)
  const dates=[...new Set(rows.map(r=>displayDate(snapshot(r).checked)))]
  $('pageTitle').textContent='Technical Analysis'+(dates.length===1?' ('+dates[0]+')':'')
  $('modes').innerHTML=''
  $('cards').innerHTML=compact(sortRows(rows,by,ascending).filter(visible),by,true,dates.length>1)
  return
 }
 if(superPage){
  $('pageTitle').textContent='Super 20'
  const result=top
  const ranks=new Map(result.rows.map(r=>[r.company,r.rank]))
  const display=(selectionLock&&by===4&&!ascending?result.rows:sortRows(result.rows,by,ascending)).filter(visible).map(r=>({...r,rank:ranks.get(r.company)}))
  $('modes').innerHTML='<a href="./">← Sectors</a>'
  $('pageTitle').textContent='Super 20'+(loaded?' · '+result.rows.length+' / 20':'')
  $('cards').innerHTML=compact(display,by)+(loaded&&!result.rows.length?'<p>No completed Stage 2 reviews yet.</p>':'')
  if(loaded&&result.provisional)$('cards').innerHTML+='<small>Provisional · Ranked by Business Rank until the sector and market-cap minimums can be met.</small>'
  return
 }
 const rows=sortRows(savedRows.filter(r=>r.sector===id),by,ascending).filter(visible)
 if(flat||only==='all')$('cards').innerHTML=rows.length?compact(rows,by):loaded?'<p>No companies in this sector yet.</p>':''
 else drawBuckets(only?rows.filter(r=>r.bike&&(only!=='four'||focusBike(r))):rows,id,only,by)
}
function setList(value){
 flat=value
 const id=rankState().id
 if(location.hash&&location.hash!=='#'+routes[id])history.replaceState(null,'','#'+routes[id])
 showRanks()
}
function sortAll(i){
 ascending=i===sortKey&&(flat||location.hash==='#super20'||location.hash==='#weekly'||location.hash==='#business')?!ascending:i===5
 sortKey=i
 if(location.hash==='#super20'||location.hash==='#weekly'||location.hash==='#business')showRanks()
 else setList(true)
}
function companyLink(r){
 return '?company='+encodeURIComponent(r.key)+(location.hash==='#super20'?'&amp;from=super20':location.hash==='#dhanwantari'?'&amp;from=dhanwantari':location.hash==='#winner'?'&amp;from=winner':'')+'&amp;sector='+routes[r.sector]+'&amp;bucket='+encodeURIComponent(r.bucket||'')
}
async function getRanks(){
 const id=++rankRequest
 rankMsg=loaded?'':'Loading companies…';showRanks()
 let actions={},weekly={},prefs={assignments:{},custom:[]},cursor='',core=[],all=[],skipped=0
 try{
 do{
 const res=await fetch('/rankings'+(cursor?'?cursor='+encodeURIComponent(cursor):''),{cache:'no-store'})
 if(!res.ok)throw Error()
 const data=await res.json();if(id!==rankRequest)return
 if(data.selection)selectionLock=data.selection;if(data.actions)actions=data.actions;if(data.reports)rankReports=data.reports;if(data.weekly)weekly=data.weekly;if(data.core)core=data.core; prefs=data.prefs||prefs;all.push(...data.rows);cursor=data.cursor;skipped+=data.skipped
 }while(cursor)
 savedRows=attachActionOnly(attachRanks(applyWeekly(coreView(all,core,prefs),weekly,prefs),rankReports),actions).map(r=>{
 if(r.format===standard)return r
 if(!r.pending&&pilotKey(r)){
 const model=pilotModel(pilotKey(r))
 return {...r,businessRank:businessModel(pilotKey(r)).total,score:[model.f,model.m,null,r.spark?.counts[0]??model.live],coverage:[100,100,0,r.plugCoverage],common:[model.f,100,null,0]}
 }
 return r.pending?r:{...r,score:[r.score[0],machineScore(r.score[1]),r.score[2],r.plugCount],coverage:[...r.coverage.slice(0,3),r.plugCoverage]}});loaded=true
 rankMsg=skipped?'Some company records could not be loaded.':''
 }catch{
 if(id!==rankRequest)return
 rankMsg='Could not refresh your reviews. '+(loaded?'Showing the previous list.':'Check your sign-in and retry.')
 }
 const savedView=typeof history!=='undefined'&&history.state?.sparkReturn
 if(savedView&&savedView.hash===location.hash){
  ;({sortKey,ascending,flat,universeFlat}=savedView)
  $('capFilter').value=savedView.cap
  $('lookup').value=savedView.search
  history.replaceState({...history.state,sparkReturn:null},'')
  requestAnimationFrame(()=>window.scrollTo(0,savedView.y))
 }
 showRanks()
}

let universeFlat=false
function drawUniverse(rows,by){
 const mixed=new Set(rows.map(r=>displayDate(snapshot(r)?.checked)).filter(Boolean)).size>1
 $('cards').innerHTML=header(rows,by)+sectors.map((sector,id)=>{
  const members=rows.filter(r=>r.sector===id)
  if(!members.length)return ''
  const buckets=new Map()
  for(const row of members){
   const name=row.bucket||'Other'
   if(!buckets.has(name))buckets.set(name,[])
   buckets.get(name).push(row)
  }
  return '<section><h3>'+esc(sector)+' · '+members.length+'</h3>'+[...buckets.keys()].sort((a,b)=>a.localeCompare(b)).map(name=>{
   const group=buckets.get(name),key='universe|'+id+'|'+name
   return '<details class=bucket data-name="'+esc(key)+'" '+(opened.get(key)??true?'open':'')+'><summary>'+esc(name)+'<b>'+group.length+'</b></summary>'+compact(group,by,false,mixed)+'</details>'
  }).join('')+'</section>'
 }).join('')+(loaded&&!rows.length?'<p>No matching companies.</p>':'')
 bindBuckets()
}
function drawBuckets(rows,id,only,by){
 const names=only?[$('pageTitle').textContent]:[...new Set(rows.map(r=>r.bucket))].sort((a,b)=>a.localeCompare(b))
 const requested=String(location.hash||'').split('/')[1]
 $('cards').innerHTML=(rows.length?header(rows,by):"")+names.map(name=>{
  const group=only?rows:rows.filter(r=>r.bucket===name)
  const key=id+'|'+name,focus=requested==='b-'+encodeURIComponent(name)
  const open=opened.get(key)??(!!only||focus)
  return '<details class=bucket data-name="'+esc(key)+'" '+(open?'open':'')+'><summary>'+esc(name)+'<b>'+group.length+'</b></summary>'+compact(group,by,false,new Set(rows.map(r=>displayDate(snapshot(r)?.checked)).filter(Boolean)).size>1)+'</details>'
 }).join('')||(loaded?'<p>No companies in this sector yet.</p>':'')
 bindBuckets(requested)
}
function bindBuckets(requested){
 const panels=$('cards').querySelectorAll?.('details')
 if(requested?.startsWith('b-'))panels?.forEach(el=>{
  if(requested==='b-'+encodeURIComponent(el.dataset.name.slice(2)))el.scrollIntoView({block:'nearest'})
 })
 panels?.forEach(el=>el.ontoggle=()=>{
  if(!el.isConnected)return
  opened.set(el.dataset.name,el.open)
  try{sessionStorage.setItem('tti-open',JSON.stringify([...opened]))}catch{}
 })
}
function rankNumber(n,i){return Number.isFinite(n)?(i>=3?String(n):n.toFixed(2)):'—'}
const metricPurpose=['Business Performance','Business Quality','','Growth Catalysts','Business Attractiveness']
function header(rows,by){
 const periods=[...new Set(rows.map(r=>r.spark?.period).filter(Boolean))]
 const sortButton=([name,id])=>{
  const purpose=metricPurpose[id],arrow=id===by?(ascending?'↑':'↓'):'↕'
  const label=purpose?'<strong>'+purpose+'</strong><span class="method">'+name+' '+arrow+'</span>':name+' '+arrow
  return '<button onclick="sortAll('+id+')" aria-label="Sort by '+(purpose?purpose+' · ':'')+name+'" class="'+(id===by?'active':'')+'">'+label+(id===3?sparkLegend:'')+'</button>'
 }
 const dates=[...new Set(rows.map(r=>displayDate(snapshot(r)?.checked)).filter(Boolean))]
 const date=dates.length===1?dates[0]:dates.length?'dates below':'pending'
 const period=periods.length===1?periods[0]:periods.length?'Latest quarterly assessments':''
 return '<div class="tableHead"><div class="identity">Company Profile</div><div class="quarterBand">Fundamental Analysis'+(period?' <small>· '+esc(period)+'</small>':'')+'</div><div class="technicalBand">Technical Analysis <small>('+esc(date)+')</small></div><span>Rank</span><span>Company</span><span>Market Cap</span>'+qMetrics.map(sortButton).join('')+sortButton(['Stage',5])+sortButton(['Weeks in stage',6])+'<span>View Chart</span></div>'
}
function compact(rows,by,withHeader=true,mixed=false){
 const dates=new Set(rows.map(r=>displayDate(snapshot(r)?.checked)).filter(Boolean))
 return (withHeader?header(rows,by):'')+'<table class=compact><tbody>'+rows.map(r=>{
 const businessLink='#rank/'+encodeURIComponent(r.ticker)
 const company=r.rankOnly?'<a href="'+businessLink+'">'+esc(r.company)+'</a>':r.pending?esc(r.company):'<a title="'+displayDate(r.date)+'" href="'+companyLink(r)+'">'+esc(r.company)+'</a>'
 const scores=r.rankOnly?'<td data-label="MACHINE">—</td><td data-label="Four Cylinder">—</td><td data-label="Live / Adverse / Watch Spark Plugs">'+momentumBar(r.company,r.spark)+'</td><td data-label="Business Rank"><a href="'+businessLink+'">'+r.businessRank+'</a></td>':r.pending?'<td colspan="2">Awaiting review</td><td data-label="Live / Adverse / Watch Spark Plugs">'+momentumBar(r.company,r.spark)+'</td><td>—</td>':qMetrics.map(([label,i])=>'<td data-label="'+metricPurpose[i]+' · '+label+'" class="'+(i===by?'selected':'')+'">'+(i===3?momentumBar(r.company,r.spark):i===4&&r.businessRank!=null?'<a href="'+companyLink(r)+'&amp;view=business">'+r.businessRank+'</a>':rankNumber(r.score[i],i))+'</td>').join('')
 const url=chartURL(r),v=snapshot(r)
 const chart=url?'<a href="'+esc(url)+'" title="'+esc(chartSymbol(r))+'" aria-label="View Chart for '+esc(r.company)+'" target="_blank" rel="noopener noreferrer">View Chart ↗</a>':'—'
 const superPage=location.hash==='#super20'
 const identity='<td>'+(r.rank||'—')+'</td><td><span class="mobileRank">'+(r.rank?'#'+r.rank+' · ':'')+'</span>'+company+(superPage?'<small class="profileSector">'+esc(sectors[r.sector])+'</small>':'')+'</td>'
 return '<tr class="tone'+(r.rank?Math.min(5,r.rank):0)+'">'+identity+'<td data-label="Market cap">'+esc(capOf(r)||r.capStatus||'—')+'</td>'+scores+'<td data-label="Stage">'+esc(v?.stage||'—')+stageMark(r.manualStage)+'</td><td data-label="Weeks in stage">'+esc(String(v?.weeks??'—'))+'</td><td class="chart">'+(v&&(mixed||dates.size>1)?'<small>'+displayDate(v.checked)+'</small>':'')+chart+'</td></tr>'
 }).join('')+'</tbody></table>'
}

function route(){
 if(start){loadCompany();return}
 $('rankingPage').hidden=false
 $('rankingPage').className=location.hash==='#super20'?'superPage':location.hash==='#dhanwantari'?'winnerPage dhanPage':location.hash==='#winner'?'winnerPage':''
 if(location.hash==='#super20'||location.hash==='#business'){sortKey=4;ascending=false}
 $('lookup').value=''
 if(loaded&&location.hash==='#super20')getRanks()
 else if(loaded)showRanks()
 else if(typeof fetch==='function')getRanks()
}
try{opened=new Map(JSON.parse(sessionStorage.getItem('tti-open')||'[]'))}catch{}
const target=String(location.hash||'').split('/')[1]
if(target?.startsWith('b-')){
 try{opened.set(rankState().id+'|'+decodeURIComponent(target.slice(2)),true)}catch{}
}
$('capFilter').onchange=showRanks
$('lookup').oninput=showRanks
$('lookup').onkeydown=e=>{if(e.key==='Enter')$('cards').querySelector('a.result')?.click()}
$('sectorTabs').onclick=e=>{if(e.target.closest('a')&&$('lookup').value){$('lookup').value='';showRanks()}}
window.addEventListener('hashchange',route)
window.addEventListener('focus',()=>{if(!start&&loaded&&location.hash==='#super20')getRanks()})
route()
