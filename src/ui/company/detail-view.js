function hospitalSummary(metrics,nh,auto){
 if(auto){const parts=metrics.split('·').map(x=>x.trim().split(': '));if(parts.length!==6||parts.some(x=>x.length!==2))return '<p>'+esc(metrics)+'</p>';const row=a=>'<dl>'+a.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>';return '<section class=hospitalSummary><h2>Executive summary</h2>'+row(parts.slice(0,3))+'<br>'+row(parts.slice(3))+'</section>'}
 const labels=nh?['Typical occupancy · India','Estimated daily ARPOB · India','India hospitals EBITDA margin']:['Occupancy','Estimated ARPOB','Hospital EBITDA margin']
 const values=metrics.split('·').map(part=>part.match(/[₹0-9][0-9,.–]*%?/)?.[0])
 const body=values.length===3&&values.every(Boolean)
  ? '<dl>'+values.map((v,i)=>'<div><dt>'+labels[i]+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>'
  : '<p>'+esc(metrics)+'</p>'
 return '<section class="hospitalSummary"><h2>Executive summary</h2>'+body+'</section>'
}
function pilotDisplay(){
 const {r,plugs,machine,engine,m,f}=pilotModel(pilotKey(a),a.sparkSupplement?reviewModel(a):undefined)
 $('nseHistoryLink').hidden=pilotKey(a)!=='NSE'
 const source={s:['Standalone','https://www.screener.in/company/'+r.symbol+'/'],d:['Group financials','https://www.screener.in/company/'+r.symbol+'/consolidated/'],b:['Dispatches','https://www.bajajauto.com/report/bajaj-report-2026.html'],...r.sources}
 const out=(url,label)=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(label)+' ↗</a>'
 function refs(ids){
  return '<footer>'+[...new Set(ids)].map(id=>out(source[id][1],source[id][0])).join('')+'</footer>'
 }
 function bullets(t,id){
  const explanation=evidenceContext(r,id,t)
  const question=r.bucket==='Private Sector Banking'&&['H','X3','Y3'].includes(id)?'How do returns, asset quality and funding costs compare with last year?':reviewQuestions[id]
  const intro=id==='A'?'':['action-v2','m-v1','c-v1','h-v1','i-v1','n-v1'].includes(r.plugs?.[id]?.[3]?.framework)?'Reviewed '+r.plugs[id][3].reviewed+' · Previously '+r.plugs[id][3].previous:explanation||question
  const list=t.split('|').map(v=>v.trim()).filter(v=>!/^Q2 FY27 review$|^No separate material activation established$/.test(v)).flatMap(v=>v.split(' ').every(k=>Object.hasOwn(r.facts,k))?v.split(' ').map(k=>r.facts[k]):[v]).map(v=>'<li>'+esc(gmmReview(r)&&Object.hasOwn(gmmEvidence,v)?gmmEvidence[v]:v).replace(/(₹?[−+]?\d[\d,]*(?:\.\d+)?(?:%| Cr| lakh)?)/g,'<strong>$1</strong>')+'</li>').join('')
  return (intro?'<p class="reviewContext">'+esc(intro)+'</p>':'')+'<ul>'+list+'</ul>'
 }
 const rows=name=>plugs.filter(o=>o.data[0]===name)
 const score=(title,val,i)=>'<button class="ptile" aria-controls="panel" aria-pressed="'+(tab===i)+'" onclick="choose('+i+')"><span>'+title+'</span><b>'+fmt(val)+' <small>/ '+(i===3?610:10)+'</small></b></button>'
 const reportPeriod=esc(r.period||'Q2 FY 2027')
 $('heading').innerHTML='<div class="phead"><h1>'+esc(r.name)+' <small class=capTag>'+quarterCaps[pilotKey(a)]+' Cap</small></h1>'+'<span>'+esc(chartSymbol(r)==='BSE:NSE'?'BSE:NSE':chartSymbol(r).replace(':',' · '))+'　 /　'+reportPeriod+'</span></div>'+(r.metrics?companySummary(r,pilotKey(a)):'')
 $('tiles').innerHTML='<div class=quarter>'+reportPeriod+'</div>'+score('MACHINE',m,0)+score('Four Cylinder',f,1)+'<div class="ptile">'+momentumBar(a.company,activeSpark,true)+'</div>'+score('Business Rank',businessModel(pilotKey(a)).total,3)+'<div class="ptile tech"><span>Technical Analysis <small>('+displayDate(weeklySnapshots[pilotKey(a)].checked)+')</small></span>'+technicalTile(pilotKey(a))+out(chartURL(r),'View Chart')+'</div>'
 const start=(t,note)=>'<h2>'+t+'</h2><p class="pnote">'+note+'</p><div class="pcards">'
 const card=(code,title,pts,sub,body)=>'<article><div class="ptop"><span>'+code+'</span><h3>'+title+'</h3>'+(pts?'<b>'+pts+'</b>':'')+'</div><p>'+sub+'</p>'+body+'</article>'
 let html
 if(tab===3)html=businessPage(pilotKey(a),out,refs)
 else if(tab===0){
  html=start('MACHINE',r.format?''+reportPeriod+' · '+esc(r.scope)+' · Weekly chart checked '+displayDate(r.weekly.checked):'Market observations compare 14 and 15 December 2026.')+r.machine.map(([rating,t,ids],i)=>card('MACHINE'[i],r.bucket==="Private Sector Banking"&&i===3?"High ROA and ROE":pilotNames[i],fmt(machine[i])+' / '+fmt(pilotWeights[i]/10),r.bucket==="Private Sector Banking"&&i===3?"Returns on bank assets and equity":pilotMeaning[i],bullets(t,"MACHINE"[i])+refs(ids))).join('')+'</div>'
 }else if(tab===1){
  html=start('Four Cylinder',''+reportPeriod+' · '+esc(r.scope)+'. New triggers are conditional estimates.'+(r.cylinders[3][0]===null?' Debt reduction is N/A. The first three cylinders are scaled from 7.5 to 10.':''))+r.cylinders.map(([v,w,existing,future,ids],i)=>'<article class="cyl"><div class="ptop"><span>0'+(i+1)+'</span><h3>'+pilotCylinder[i]+'</h3><b>'+(v===null?'N/A':fmt(engine[i][0]+engine[i][1])+' / 2.5')+'</b></div>'+(i===3&&r.debtReview?'<p>'+esc(r.debtReview.reason)+'</p><details><summary>Debt scoring rule</summary><p>Zero or negligible funded debt earns 2.5. A material borrowing increase of 15% or more earns zero. Otherwise current points range from 0.3 for a 5–15% increase to 1.2 for a reduction of at least 15%. The outlook rewards cash available after investment, targets and funded repayments. Leases are shown separately.</p></details>':'')+'<div class="cpair">'+[existing,future].map((t,j)=>'<section><h4>'+(j?'New':'Existing')+' triggers <b>'+(v===null?'N/A':fmt(engine[i][j])+' / '+(j?'1':'1.5'))+'</b></h4>'+bullets(t,(j?'Y':'X')+i)+'</section>').join('')+'</div>'+refs(ids)+'</article>').join('')+'</div>'
 }else{
  const hits=rows(filter)
  html=start(filter+' Spark Plugs · '+hits.length,''+reportPeriod+' · '+(['No live triggers','Story','Watchlist','Entry Candidate'][Math.min(3,rows('Live').length)])+' · Subject to technical confirmation. Each trigger appears once.')+hits.map(({c,title,meaning,data})=>card(c,title,'',meaning,bullets(data[1],c)+refs(data[2]))).join('')+'</div>'+(!hits.length?'<p>No '+filter+' Spark Plugs currently recorded.</p>':'')
 }
 $('panel').innerHTML=html
 $('case').innerHTML=$('decision').innerHTML=''
 $('record').innerHTML=record()
}
