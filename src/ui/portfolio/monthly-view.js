let dhanFilter='All',tranches=null
function dhanRows(rows){
 return winnerSelection(rows).ranked.map(r=>{
  const signal=novSignals[r.ticker]||{status:'Pending',n:0}
  const [live,bad]=r.spark.counts,weekly=snapshot(r),weeks=weekly.weeks
  const early=Number.isInteger(weeks)&&weeks>=1&&weeks<20&&!weekly.manual
  const priority=signal.status==='Add'&&early&&live>=3&&live>bad
  return {...r,signal,live,bad,weekly,early,priority}
 }).sort((a,b)=>Number(b.priority)-Number(a.priority)||a.overall-b.overall)
}
async function loadTranches(){
 try{
  const res=await fetch('/tranches',{cache:'no-store'})
  if(!res.ok)throw Error()
  tranches=await res.json()
 }catch{tranches=false}
 if(location.hash==='#dhanwantari')showRanks()
}
async function recordTranches(el,ticker){
 const value=el.value
 el.disabled=true
 const note=el.nextElementSibling
 note.textContent='Saving…'
 try{
  const res=await fetch('/tranches',{method:'POST',headers:{'content-type':'application/json','x-tti':'tranches'},body:JSON.stringify({ticker,count:value})})
  if(!res.ok||(await res.json()).count!==value)throw Error()
  tranches[ticker]=value
  note.textContent=value==='5'?'Complete':'Saved'
 }catch{el.value=tranches[ticker]||'';note.textContent='Save failed'}
 el.disabled=false
}
function dhanDetail(r){
 const s=r.signal
 return '<div class="dhDetail" hidden><b>November 2026 · '+esc(r.company)+'</b><p>'+(s.status==='Pending'?'Only '+s.n+' consecutive closes available. RSI needs at least 15 and relative strength needs 13.':
 'Adjusted close ₹'+s.close.toFixed(2)+' vs ₹'+s.prior.toFixed(2)+' in November 2025. Monthly RSI '+s.rsi.toFixed(2)+(s.rsi>=55?' ≥ 55':' < 55')+' · Relative strength '+(100*s.rs).toFixed(2)+'% vs Nifty 50 · '+s.n+' monthly closes.'+(Math.abs(s.rsi-55)<2?' Near the RSI threshold. Verify with the full chart.':''))+'</p><p>Weekly reading · '+esc(r.weekly.checked)+' · '+r.weekly.weeks+' weeks in Stage 2'+(r.weekly.manual?' (manual)':r.early?' (early)':' (mature)')+'. '+r.live+' Live and '+r.bad+' Adverse Sparks. '+(r.bad?'Review adverse evidence before considering a tranche.':'')+'</p><a href="https://stockexact.com/stocks/'+encodeURIComponent(r.ticker)+'/share-price-history" target="_blank" rel="noopener">Price history ↗</a> · <a href="'+companyLink(r)+'">Company research →</a></div>'
}
function renderDhan(visible,q){
 $('pageTitle').textContent='Dhanwantari'
 $('modes').innerHTML='<a href="#winner">Winner Portfolio</a> <a href="#business">Portfolio Universe</a>'
 $('selection').innerHTML='November 2026 · Closed monthly candle · Dhanwantari 1.0'
 if(!loaded){$('cards').innerHTML='';return}
 if(tranches===null){tranches=undefined;loadTranches()}
 const rows=dhanRows(savedRows).filter(r=>visible(r)&&(!q||[r.company,r.ticker].some(v=>normalize(v).includes(q))))
 const filters=['All','Priority','Add','Hold','Exit','Pending']
 const match=(r,k)=>k==='All'||(k==='Priority'?r.priority:r.signal.status===k)
 const subset=rows.filter(r=>match(r,dhanFilter))
 $('cards').innerHTML='<div class="dhFilters">'+filters.map(k=>'<button aria-pressed="'+(k===dhanFilter)+'" onclick="dhanFilter=\''+k+'\';showRanks()"><i class="dhDot '+k+'"></i>'+k+' <b>'+rows.filter(r=>match(r,k)).length+'</b></button>').join('')+'</div>'+
 '<details class="winRules"><summary>How signals and priority work</summary><p>November only · Add when RSI(14) ≥ 55 and 12-month relative strength is positive. Exit when RSI is below 55 and relative strength is zero or negative. Hold when they disagree. Missing history stays pending. The colours are technical signals, not orders.</p><p>Wilder RSI starts with the first 14 changes in the available adjusted series. A longer chart history can change the result. The Nifty 50 closed at <a href="https://www.moneycontrol.com/news/business/markets/taking-stock-sensex-nifty-end-flat-amid-volatility-up-2-in-november-13701443.html">26,202.95</a> in November 2025 and <a href="https://upstox.com/news/market-news/stocks/market-wrap-nov-30-nifty-50-crosses-26-100-sensex-jumps-1-681-pts-icici-bank-top-gainer/article-204184/">26,150.55</a> in November 2026.</p><p>Priority for review combines a November green signal with the latest saved Stage 2 reading (weeks 1–19), at least three Live signals and more Live than Adverse. Each group follows Winner rank. This includes December research and cannot be used as a November backtest. Tranches record your completed purchases only. A blank entry means unknown.</p></details>'+
 '<section class="winGrid"><header><h3>Monthly signals</h3><small>'+subset.length+' companies · Select a dot for details</small></header><div class="dhRow dhHead"><span>Company</span><span>Cap</span><span>Nov 26</span><span>Latest S2</span><span>Live / Adverse</span><span>Tranches</span></div>'+
 (subset.map(r=>'<div class="dhRow"><div><a href="'+companyLink(r)+'">'+esc(r.company)+'</a><small>Winner #'+r.overall+(r.priority?' · Priority':'')+'</small></div><span>'+r.cap+'</span><button aria-label="'+esc(r.company)+' November '+r.signal.status+'" aria-expanded="false" onclick="toggleWinner(this)"><i class="dhDot '+r.signal.status+'"></i>'+r.signal.status+'</button><span>'+r.weekly.weeks+' weeks<small>'+esc(r.weekly.checked)+'</small></span><span>'+r.live+' / '+r.bad+(r.bad>=3?'<small>Review risks</small>':'')+'<small class="dhMobile">Live / Adverse</small></span><div><select aria-label="Completed tranches for '+esc(r.company)+'" '+(!tranches?'disabled':'')+' onchange="recordTranches(this,\''+r.ticker.replace(/[^A-Z0-9]/g,'')+'\')"><option value="">— / 5</option>'+[0,1,2,3,4,5].map(i=>'<option value="'+i+'" '+(tranches?.[r.ticker]===String(i)?'selected':'')+'>'+i+' / 5</option>').join('')+'</select><small role="status">'+(tranches===false?'Unavailable':tranches?.[r.ticker]==='5'?'Complete':'')+'</small></div></div>'+dhanDetail(r)).join('')||'<p>No companies match this filter.</p>')+'</section>'
}
