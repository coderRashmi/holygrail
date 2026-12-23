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
 const s2=null
 const top=superPage?selectionLock?{rows:lockedRows(selectionLock.super20,savedRows).map((r,i)=>({...r,rank:i+1})),provisional:false}:rollingTwenty(savedRows.filter(r=>!['FINEORG','NH'].includes(r.ticker)||r.score[3]>=3)):null
 const universeSvg='<svg width="23" height="23" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg>'
 const universeCount=savedRows.filter(r=>visible(r)).length
 $('sectorTabs').innerHTML=sectors.map((n,i)=>{
  const count=savedRows.filter(r=>r.sector===i&&visible(r)).length
  return '<a href="#'+routes[i]+'" '+(!superPage&&!q&&!/^#(business|rank|weekly)/.test(location.hash)&&id===i?'aria-current="page"':'')+'><svg width="23" height="23" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+sectorIcons[i]+'"/></svg><strong>'+n+'</strong><span>'+(loaded?count+(count===1?' company':' companies'):'…')+'</span></a>'
 }).join('')+'<a href="#business" '+(location.hash==='#business'?'aria-current="page"':'')+'>'+(universeSvg)+'<strong>Portfolio Universe</strong><span>'+(loaded?universeCount+(universeCount===1?' company':' companies'):'…')+'</span></a>'
 $('rankStatus').textContent=rankMsg
 $('pageTitle').textContent=q?'Search results':only===true?'Two-wheelers':sectors[id]
 $('selection').innerHTML=top?capSummary(top.rows,true)+' · <a href="#business">Portfolio Universe</a> <a href="#winner">Winner Portfolio</a>':''
 if(selectionLock&&top)$('selection').innerHTML+=' · Selection frozen during Spark Plug review'
 $('modes').innerHTML=q||superPage?'':'<a href="#business">Portfolio Universe</a> <a href="#winner">Winner Portfolio</a> <button onclick="setList(false)" aria-pressed="'+!(flat||only)+'">Buckets</button><button onclick="setList(true)" aria-pressed="'+!!(flat||only)+'">Entire sector</button>'
 if(location.hash==='#dhanwantari')return renderDhan(visible,q)
 if(location.hash==='#winner/v2')return renderWinnerPreview(visible,q)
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
  const rows=savedRows
  $('pageTitle').textContent='Portfolio Universe ('+rows.filter(visible).length+')'
  $('modes').innerHTML='<a href="#winner">Winner Portfolio</a>'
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
