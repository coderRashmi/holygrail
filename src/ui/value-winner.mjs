export const valueUI=String.raw`<style>.winnerPage #cards .winGrid{--cols:52px 140px 72px 96px 96px 96px 90px 60px 90px 48px 90px 90px 90px 90px}
.winnerPage #cards .winGrid .tableHead .quarterBand{grid-column:span 6}
.winnerPage #cards .winGrid .compact tbody tr td:is(.miniSparks,.valueCell){padding:5px 2px}
#cards .winGrid .miniSparks .spWrap{width:84px;max-width:100%;margin:0 auto}
#cards .winGrid .miniSparks .spBar{display:flex;align-items:center;justify-content:center;gap:2px;padding:3px 2px;border-radius:18px;background:#213c56;box-shadow:inset 0 1px 3px #102b42}
#cards .winGrid .miniSparks .spBar button{flex:0 0 24px!important;min-width:24px;height:24px;border-radius:50%;font:700 12px system-ui;text-shadow:none;opacity:1;border:1px solid #ffffff36}
#cards .miniSparks .spBar .sp0{background:#80e5b4;color:#074638}
#cards .miniSparks .spBar .sp1{background:#ffa6a0;color:#721929}
#cards .miniSparks .spBar .sp2{background:#ffda83;color:#643708}
#cards .miniSparks .spBar button:hover{box-shadow:0 0 0 2px white}
#cards .miniSparks .spDate{padding:2px 0;min-height:22px;font-size:11px;line-height:1;width:100%}
.VALUE{--vt:#07654d;--vb:#d9f7eb;--ve:#91d7bd}
.GARP{--vt:#175aa0;--vb:#e1f0ff;--ve:#a9cff2}
.PREMIUM{--vt:#87460c;--vb:#fff0d6;--ve:#efd099}
.emptyValue{--vt:#456079;--vb:#edf2f8;--ve:#ccd9e8}
#cards .winGrid .valueCell .valueTag{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-width:72px;min-height:29px;font:750 10.5px system-ui;letter-spacing:.035em;background:var(--vb);border:1px solid var(--ve);color:var(--vt);text-decoration:none;border-radius:16px;white-space:nowrap;padding:5px 6px}
#cards .winGrid .valueCell a.valueTag:hover{box-shadow:0 0 0 2px var(--ve)}
#companyPage.pilot #tiles.valueLayout{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin:18px 0}
#companyPage.pilot #tiles.valueLayout .quarter{grid-column:1/-1;text-align:left;background:transparent;color:#43647d;padding:0;letter-spacing:.1em;font-size:12px}
#companyPage.pilot #tiles.valueLayout .quarter:before{content:'BUSINESS REVIEW   /   ';color:#116877}
#companyPage.pilot #tiles.valueLayout .firePair{display:contents}
#companyPage.pilot #tiles.valueLayout .ptile{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;text-align:left;box-sizing:border-box;min-width:0;min-height:124px;position:relative;grid-column:auto;grid-row:auto;gap:6px;font:650 14px/1.35 system-ui;padding:16px;border-radius:15px;background:white;border:1px solid #d3e1eb;color:#173a5f;box-shadow:0 3px 9px #112e4a08;text-decoration:none}
#companyPage.pilot #tiles.valueLayout .ptile:is(button,a):hover{border-color:#2a7791;box-shadow:0 3px 14px #14466418}
#companyPage.pilot #tiles.valueLayout .ptile:is(button,a):focus-visible{outline:3px solid #207aa9;outline-offset:1px}
#companyPage.pilot #tiles.valueLayout .ptile>b{font:740 29px/1.25 system-ui;letter-spacing:-.04em}
#companyPage.pilot #tiles.valueLayout .ptile>b small{font-size:14px;letter-spacing:0;font-weight:550}
#companyPage.pilot #tiles.valueLayout .ptile>small{font:500 12px/1.35 system-ui;color:inherit;opacity:.82;letter-spacing:0}
#companyPage.pilot #tiles.valueLayout .valScore[aria-pressed=true]{background:linear-gradient(130deg,#123558,#1b5991);color:white;border-color:#164b7a}
#companyPage.pilot #tiles.valueLayout .valScore[aria-pressed=true] small{color:white}
#companyPage.pilot #tiles.valueLayout .firePair a.ptile{background:linear-gradient(130deg,#f0faf8,#def4f0);border-color:#b5ded5;color:#115f57;flex-direction:row;align-items:center;justify-content:flex-start;flex-wrap:nowrap}
#companyPage.pilot #tiles.valueLayout .firePair a.ptile span{font-size:15px}
#companyPage.pilot #tiles.valueLayout .firePair a.ptile svg{width:43px;height:51px}
#companyPage.pilot #tiles.valueLayout .ptile.valueTile{border-color:var(--ve);color:var(--vt);background:linear-gradient(135deg,white,var(--vb))}
#companyPage.pilot #tiles.valueLayout .valueTile>b{font-size:clamp(17px,1.7vw,23px);letter-spacing:.015em}
#companyPage.pilot #tiles.valueLayout .ptile.valSpark{grid-column:span 2;flex-direction:column;align-items:stretch;gap:5px;min-height:110px}
#companyPage.pilot #tiles.valueLayout .valSpark .spWrap{max-width:100%}
#companyPage.pilot #tiles.valueLayout .valSpark .spLegend{justify-content:flex-start;gap:12px;flex-wrap:wrap}
#companyPage.pilot #tiles.valueLayout .valSpark .spLegend span{font-size:11px}
#companyPage.pilot #tiles.valueLayout .ptile.tech{grid-column:span 3;flex-direction:row;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;background:#f1f6fb}
#companyPage.pilot #tiles.valueLayout .tech>span:first-child{display:grid;gap:4px}
#companyPage.pilot #tiles.valueLayout .tech .snapshot{display:block;flex:1 1 160px}
@media(max-width:920px){
#companyPage.pilot #tiles.valueLayout{grid-template-columns:repeat(6,minmax(0,1fr))}
#companyPage.pilot #tiles.valueLayout .ptile{grid-column:span 2;min-height:110px;padding:13px}
#companyPage.pilot #tiles.valueLayout :is(.firePair a.ptile,.ptile.valueTile,.ptile.valSpark,.ptile.tech){grid-column:span 3}
}
@media(max-width:620px){
#companyPage.pilot #tiles.valueLayout{grid-template-columns:repeat(2,minmax(0,1fr))}
#companyPage.pilot #tiles.valueLayout .ptile,#companyPage.pilot #tiles.valueLayout .firePair a.ptile{grid-column:span 1;padding:12px}
#companyPage.pilot #tiles.valueLayout .ptile:is(.valSpark,.tech,.valueTile){grid-column:1/-1}
#companyPage.pilot #tiles.valueLayout .valueTile{min-height:78px;flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:space-between}
#companyPage.pilot #tiles.valueLayout .firePair a.ptile svg{width:31px}
#companyPage.pilot #tiles.valueLayout .firePair a.ptile span{font-size:13px}
#companyPage.pilot #tiles.valueLayout .valScore>b{font-size:23px}
}</style><script>(function valueMount(){
 if(typeof renderWinners!=='function'||typeof applyWinnerSort!=='function')return
 let values={},ready=false
 const key=s=>String(s||'').replace(/[^a-z0-9]/gi,'').toUpperCase()
 const read=t=>Object.hasOwn(values,key(t))?values[key(t)]:null
 const sortBefore=applyWinnerSort,renderBefore=renderWinners
 const order={VALUE:0,GARP:1,PREMIUM:2}
 applyWinnerSort=function(rows,options){
  if(options.col!=='value')return sortBefore(rows,options)
  return rows.slice().sort((a,b)=>{
   const l=read(a.ticker),r=read(b.ticker)
   if(!l||!r)return Number(!!r)-Number(!!l)
   return (order[l.label]-order[r.label])*(options.dir==='asc'?1:-1)||(a.ipr??Infinity)-(b.ipr??Infinity)
  })
 }
 function badge(t,tile=false){
  const v=read(t),el=document.createElement(v?'a':'span')
  el.className=(tile?'ptile valueTile ':'valueTag ')+(v?.label||'emptyValue')
  el.dataset.val=key(t)
  if(v)el.href='/value/'+key(t)
  el.title=v?key(t)+' · '+v.label+' · '+(v.bank?'ROE':'EPS growth')+' gap '+v.gap+' pp · '+v.date:ready?'No matching valuation':'Loading valuation'
  el.setAttribute('aria-label',el.title)
  const label=v?.label||(ready?'—':'…')
  if(tile){
   const title=document.createElement('span'),rating=document.createElement('b'),sub=document.createElement('small')
   title.textContent='VALUE'+(v?' ↗':'')
   rating.textContent=label
   sub.textContent=v?(v.bank?'ROE':'Growth')+' gap '+(v.gap>0?'+':'')+v.gap.toFixed(1)+' pp':el.title
   el.append(title,rating,sub)
  }else el.textContent=label
  return el
 }
 function company(){
  const tiles=document.querySelector('#companyPage.pilot #tiles')
  const pair=tiles?.querySelector('.firePair')
  if(!pair||tiles.querySelector('.valueTile'))return
  const t=pair.querySelector('[data-ticker]')?.dataset.ticker||a?.ticker
  if(!t)return
  tiles.classList.add('valueLayout')
  const spark=tiles.querySelector('.spWrap')?.closest('.ptile'),tech=tiles.querySelector('.tech')
  if(spark)spark.classList.add('valSpark')
  for(const [i,desc] of [[0,'Business quality'],[1,'Financial performance'],[3,'Business attractiveness']]){
   const b=tiles.querySelector('button[onclick="choose('+i+')"]')
   if(!b)continue
   b.classList.add('valScore')
   const sub=document.createElement('small')
   sub.textContent=desc
   b.append(sub)
  }
  pair.after(badge(t,true))
  if(spark&&tech)tech.before(spark)
 }
 if(typeof pilotDisplay==='function'){
  const display=pilotDisplay
  pilotDisplay=function(...args){display(...args);company()}
  company()
 }
 function decorate(){
  const grid=document.querySelector('#cards .winGrid'),head=grid?.querySelector('.tableHead')
  if(!head||head.querySelector('.valueSort'))return
  const spark=head.querySelector('button[onclick*="catalysts"]')
  if(!spark||!spark.nextElementSibling)return
  const arrow=winnerSort.col==='catalysts'?(winnerSort.dir==='asc'?'↑':'↓'):'↕'
  spark.innerHTML='<strong>Sparks</strong><span class="method">L · A · W '+arrow+'</span>'
  spark.title='Live · Adverse · Watch — sort by Live count'
  const b=document.createElement('button')
  b.className='valueSort'+(winnerSort.col==='value'?' active':'')
  b.title='Sort by valuation · VALUE, GARP, PREMIUM'
  b.innerHTML='<strong>VALUE</strong><span class="method">RDCF '+(winnerSort.col==='value'?(winnerSort.dir==='asc'?'↑':'↓'):'↕')+'</span>'
  b.onclick=()=>sortWinner('value')
  spark.nextElementSibling.after(b)
  for(const row of grid.querySelectorAll('table.compact tbody tr')){
   if(row.cells.length===1){row.cells[0].colSpan=14;continue}
   if(row.cells.length!==13)continue
   const t=row.querySelector('.fireDot')?.dataset.ticker||row.cells[1].querySelector('a')?.textContent
   const s=row.cells[6]
   s.classList.add('miniSparks')
   s.dataset.label='Spark Plugs'
   for(const btn of s.querySelectorAll('.spBar button'))btn.title=btn.getAttribute('aria-label')
   const hist=s.querySelector('.spDate')
   if(hist){
    hist.title=hist.textContent
    const date=hist.textContent.match(/\d{4}-\d\d-\d\d/)
    hist.textContent=(date?date[0].slice(5).split('-').reverse().join('/'):'History')+' ↗'
   }
   const slot=row.insertCell(8)
   slot.dataset.label='VALUE'
   slot.className='valueCell'
   slot.append(badge(t))
  }
 }
 renderWinners=function(...args){renderBefore(...args);decorate()}
 decorate()
 function refresh(data){
  values=data||{}
  ready=true
  for(const el of document.querySelectorAll('[data-val]'))el.replaceWith(badge(el.dataset.val,el.classList.contains('valueTile')))
  if(document.querySelector('.winGrid')&&winnerSort.col==='value')showRanks()
 }
 fetch('/value/summary',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(refresh,()=>refresh(null))
})()</script>`
