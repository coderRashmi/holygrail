const c4esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const c4num=v=>Number.isFinite(v)?String(+v.toFixed(2)):'—'
export function strengthCard({input:x,result:r,old,current,four,oldFour}){
 const title='<div class="ptop"><span>04</span><h3>Financial Strength &amp; Debt Management</h3><b>'+c4num(current)+' / 2.5</b></div>'
 const note='<p>Previous debt score '+old+' · Four Cylinders '+oldFour+' → '+four+'</p>'
 if(!r)return title+note+'<p>'+(x.bank?'Banking assessment retained.':'Incomplete evidence. Prior assessment retained.')+'</p>'
 const link=(url,name)=>/^https:\/\//.test(url)?'<a target="_blank" rel="noopener noreferrer" href="'+c4esc(url)+'">'+name+' ↗</a>':''
 const values=[
  ['Borrowings',x.debt0+' → '+x.debt,r.debtGrowth===null?(x.debt?'New debt':'No debt'):c4num(r.debtGrowth)+'%'],
  ['Net debt / equity',x.debt+' − '+(r.bounded?'cash (upper bound uses zero)':x.cash)+' over '+x.equity,(r.bounded?'≤ ':'')+c4num(r.leverage)+'×'],
  ['Interest coverage',x.pilot?'Reported Q2':x.ebit+' EBIT / '+x.interest+' interest',r.noExpense?'Interest rounds to 0':c4num(r.cover)+'×'],
  ['Operating cash flow',x.cfo0+' → '+x.cfo,r.cashGrowth===null?(x.cfo>0?'Recovery':'Non-positive'):c4num(r.cashGrowth)+'%'],
  ['Free cash flow','After capital expenditure',c4num(x.fcf)]
 ]
 return title+note+'<div style="overflow:auto"><table style="width:100%"><thead><tr><th>Test</th><th>Inputs · ₹ cr</th><th>Result</th><th>Points</th></tr></thead><tbody>'+
 values.map(([k,i,v],j)=>'<tr><td>'+k+'</td><td>'+c4esc(i)+'</td><td>'+c4esc(v)+'</td><td>'+r.pts[j]+' / 0.5</td></tr>').join('')+'</tbody></table></div>'+
 '<p>'+ (x.url.includes('/consolidated/')?'Consolidated':'Standalone')+' · Debt Mar → Sep 2026 · '+(x.pilot?'H1 FY26 → H1 FY27 cash flows · Q2 FY27 coverage': 'FY25 → FY26 cash flows · '+(x.ticker==='NSE'?'FY26':'TTM Sep 2026')+' coverage')+'</p>'+
 (r.review.length?'<p><b>Review</b> · '+c4esc(r.review.join(' · '))+'</p>':'')+
 '<p>'+link(x.url,x.pilot?'TVS filing':'Screener')+(x.extra?' · '+link(x.extra,'Balance sheet'):'')+' · <a href="/financial-strength">Stage 2 comparison &amp; rules</a></p>'
}
export function strengthPage(rows){
 const up=rows.filter(c=>c.current>c.old).length,down=rows.filter(c=>c.current<c.old).length
 return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Stage 2 · Financial strength | Dhanvantari</title>
 <style>body{background:#f2f6fa;color:#16314e;font:15px/1.55 system-ui;margin:auto;max-width:1000px;padding:18px;font-variant-numeric:tabular-nums}header{background:#10334c;color:white;padding:20px;border-radius:14px}h1,h3,p{margin:6px 0}article,details{margin:12px 0;background:white;border:1px solid #d9e5eb;border-radius:12px;padding:16px;overflow:auto}table{width:100%;border-collapse:collapse}th,td{padding:8px;text-align:right;white-space:nowrap;border-bottom:1px solid #e6edf0}th:first-child,td:first-child{text-align:left}th{background:#edf4f9}a,.up{color:#006855}.down{color:#a63722}summary{font-weight:650;cursor:pointer}.ptop{display:flex;align-items:center;gap:14px}.ptop b{margin-left:auto}a:focus,details:target{outline:2px solid teal}</style>
 <a href="/#winner">← Winner Portfolio</a><header><small>DHANVANTARI · Q2 FY27 · 30 DEC 2026</small><h1>Stage 2 financial strength</h1>${rows.length} companies · ${up} improved · ${down} declined · ${rows.length-up-down} unchanged</header>
 <article>Stage 2 snapshot at rollout. Select a ticker for its five tests. Banks retain their existing assessment. The 6-point threshold applies to the full Four Cylinder score. Other eligibility rules still apply.
 <table><thead><tr><th>Company</th><th>Old / 2.5</th><th>New / 2.5</th><th>Change</th><th>Four / 10</th><th>Check</th></tr></thead><tbody>
 ${rows.map(({input:x,old,current,oldFour,four,result:r})=>'<tr><td><a href="#'+c4esc(x.ticker)+'">'+c4esc(x.ticker)+'</a></td><td>'+old+'</td><td>'+current+'</td><td class="'+(current>old?'up':current<old?'down':'')+'">'+(current>old?'+':'')+c4num(current-old)+'</td><td>'+oldFour+' → '+four+'</td><td>'+(x.bank?'Bank retained':!r?'Pending':(oldFour<6&&four>=6?'Crossed 6 ':'')+(r.review.length?'Review':''))+'</td></tr>').join('')}
 </tbody></table></article>
 <article><h3>How the five tests work</h3><p>Each earns 0, 0.25 or 0.5. Stable or falling debt earns full points, a rise below 15% earns half, and growth of 15% or more or borrowing from zero earns none. Net debt/equity earns full points through 0.5× and half through 1×. Where gross debt alone proves the top band, the ratio is shown as an upper bound.</p>
 <p>Interest coverage earns full points at 8× and half at 3×. Positive EBIT with zero reported interest earns full points. Positive operating cash flow growing at least 10% earns full points. Flat to under 10% growth or a return to positive cash flow earns half. Positive free cash flow earns full points and break-even earns half.</p>
 <p>Source amounts are rounded. Screener borrowings can include lease liabilities. EBIT uses operating profit less depreciation. TVS uses the standalone filing, excluding leases and captive financing debt. Review flags cover low coverage, high leverage, consecutive negative operating cash flows or rising debt alongside a lower September quarter operating margin year over year. They do not alter the five scores.</p></article>
 ${rows.map(c=>'<details id="'+c4esc(c.input.ticker)+'" open><summary>'+c4esc(c.input.ticker)+' · '+c.old+' → '+c.current+'</summary>'+strengthCard(c)+'</details>').join('')}</html>`
}
export function strengthUI(){
 return `<script>(function(){
  if(typeof renderWinners==='function'){
   const renderBefore=renderWinners
   renderWinners=function(...args){
    renderBefore(...args)
    const scores=new Map(buildGrowthPortfolio().map(row=>[row.ticker,row.four]))
    for(const tr of document.querySelectorAll('.winGrid tbody tr')){
     const four=scores.get(tr.cells[1]?.querySelector('a')?.textContent.trim())
     if(Number.isFinite(four)&&tr.cells[4]&&Math.round(four*10)!==four*10)tr.cells[4].textContent=four.toFixed(2)
    }
   }
  }
  if(typeof pilotDisplay!=='function')return
  const prior=pilotDisplay
  pilotDisplay=function(...args){
   prior(...args)
   const change=a?.financialStrength
   if(!change?.result)return
   const value=document.querySelector('#tiles button[onclick="choose(1)"] b')
   if(value)value.firstChild.textContent=change.four+' '
   const card=document.querySelectorAll('#panel article.cyl')[3]
   if(card)card.innerHTML=change.card
  }
 })()</script>`
}