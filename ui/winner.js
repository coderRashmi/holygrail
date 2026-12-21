// Rank the entire reviewed universe before applying any display filters.
function winnerSelection(rows){
 const ranked=[]
 for(const r of rows){
  const counts=r.spark?.counts,cap=capOf(r)
  if(!r.complete||r.pending||snapshot(r)?.stage!=='S2'||!['Large','Mid','Small'].includes(cap)||!sectors[r.sector]||!r.bucket||counts?.length!==3||!counts.every(Number.isInteger)||counts.reduce((a,b)=>a+b,0)+r.spark.neutral!==21||![r.score?.[0],r.score?.[1],r.businessRank].every(Number.isFinite))continue
  const parts=[3.5*r.score[1],3*r.score[0],20*r.businessRank/610,Math.min(15,Math.max(0,2.5*counts[0]-3.75*counts[1]))]
  ranked.push({...r,cap,parts,points:parts.reduce((a,b)=>a+b,0)})
 }
 ranked.sort((a,b)=>b.points-a.points||b.score[1]-a.score[1]||a.ticker.localeCompare(b.ticker))
 ranked.forEach((r,i)=>r.overall=i+1)
 if(typeof selectionLock!=='undefined'&&selectionLock){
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
function renderWinners(visible,q){
 const {ranked,winners,reserves}=winnerSelection(savedRows)
 $('pageTitle').textContent='Winner Portfolio'
 $('modes').innerHTML='<a href="#business">Portfolio Universe</a> <a href="#reserves" onclick="document.getElementById(\'reserves\')?.scrollIntoView();return false">Ranked Reserves ↓</a>'
 $('selection').innerHTML=loaded?ranked.length+' reviewed S2 companies · '+winners.length+' selected · '+reserves.length+' reserves'+(selectionLock?' · Selection frozen during Spark Plug review':''):''
 if(!loaded){$('cards').innerHTML='';return}
 const reason=r=>{
  if(!winners.length)return 'Selection pending'
  if(selectionLock)return 'Reserve at review start'
  const peers=winners.filter(x=>x.sector===r.sector)
  if(peers.filter(x=>x.bucket===r.bucket).length>=2)return 'Industry limit · 2 of 2'
  if(peers.length>=4)return 'Sector limit · 4 of 4'
  return r.overall<=14?'Diversification rules':'Below selection cutoff'
 }
 function grid(rows,reserve){
  const label=reserve?'Ranked Reserves':'Selected companies'
  const matches=rows.filter(r=>visible(r)&&(!q||[r.company,r.ticker,r.symbol].some(s=>normalize(s||'').includes(q))))
  const summary=matches.length===rows.length?rows.length:matches.length+' of '+rows.length
  return '<section class="winGrid '+(reserve?'reserve':'primary')+'" '+(reserve?'id="reserves"':'')+'><header><h3>'+label+' <span>'+summary+'</span></h3><small>'+capSummary(rows)+'</small></header>'+
  '<div class="winLine winLabels"><span>'+(reserve?'Reserve':'PF')+' #</span><span>Overall #</span><span>Company</span><span>Sector &amp; industry</span><span>Cap</span><span>Winner /100</span><span>'+(reserve?'Reserve reason':'Growth Catalysts')+'</span></div>'+
  (matches.map(r=>{
   const i=rows.indexOf(r)+1
   return '<div class="winLine"><b>'+(reserve?'R':'')+i+'</b><span>#'+r.overall+'</span><a href="'+companyLink(r)+'">'+esc(r.company)+'</a><span>'+esc(sectors[r.sector])+'<small>'+esc(r.bucket)+'</small></span><span>'+esc(r.cap)+'</span><button class="winScore" aria-label="Score breakdown for '+esc(r.company)+'" aria-expanded="false" onclick="toggleWinner(this)">'+r.points.toFixed(2)+' ⌄</button><div>'+(reserve?reason(r):momentumBar(r.company,r.spark))+'</div></div>'+
   '<div class="winProof" hidden>'+['MACHINE /35','Four Cylinders /30','Business Rank /20','Spark Plugs /15'].map((name,j)=>'<span>'+name+' <b>'+r.parts[j].toFixed(2)+'</b></span>').join('')+(reserve?momentumBar(r.company,r.spark):'')+'</div>'
  }).join('')||'<p>'+(rows.length?'No matches for these filters.':'No companies in this group.')+'</p>')+'</section>'
 }
 $('cards').innerHTML='<details class="winRules"><summary>How the portfolio is selected</summary><p>The highest combined score wins across all five sectors, with 1–4 per sector, at most two per industry and at least three mid-caps and three small-caps. Only complete Stage 2 assessments with 21 classifications qualify.</p><p>MACHINE × 3.5 + Four Cylinders × 3 + Business Rank × 20/610 + Spark Plugs. Each Live adds 2.5 and each Adverse subtracts 3.75, bounded between 0 and 15. Watch and Neutral add zero. Select a score to see its components. Filters preserve overall ranks.</p></details>'+
  (winners.length?'':'<p>No eligible set of 14 meets every constraint. All ranked companies are shown below.</p>')+grid(winners,false)+grid(reserves,true)
}
function toggleWinner(button){
 const panel=button.parentElement.nextElementSibling
 panel.hidden=!panel.hidden
 button.setAttribute('aria-expanded',String(!panel.hidden))
}
