const fmt=v=>Number.isFinite(v)?Number(v.toFixed(2)).toString():'—',pct=v=>fmt(v)+(Number.isFinite(v)?'%':''),sign=n=>(n>0?'+':'')+n
const tag=(s,c='')=>'<span class="tag '+c+'">'+esc(s)+'</span>',table=(h,rows)=>'<div class=scroll><table><thead><tr>'+h.split('|').map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
const questions=['Structural tailwinds','Returns on new investment','Moat and growth runway','Management delivery','Durable customer demand','Operating and financial efficiency','Replication and monetisation']
const icons=['M12 2 3 6v6c0 5 9 10 9 10s9-5 9-10V6z M8 12l3 3 5-6','M4 21v-6h3v6z M11 21V9h3v12z M18 21V3h3v18z','M14 2 4 14h7l-1 8 10-13h-8z']
let a=null,x=null,tab=0,filter='All',query=''
const coverage=v=>pct(v)+(v<99.999?' · Provisional':' · Rated')
function render(){
 $('heading').innerHTML=a?'<div class="line space"><h1>'+esc(a.company)+'</h1>'+tag(a.sector+' · '+a.date)+'</div>':''

 $('companyPage').className=pilotKey(a)?'pilot':''
 if(pilotKey(a))return pilotDisplay()
 if(tab===3)tab=0
 const info=x?[['MACHINE',fmt(machineScore(x.quality.value)),'/ 10',coverage(x.quality.coverage)],['Four Cylinder',fmt(x.now.value),'/ 10','Forward '+fmt(x.next.value)+' / 10'],['Spark Plugs','','','']]:[['MACHINE','Quality','','7 business dimensions'],['Four Cylinder','Earnings','','Current and forward'],['Spark Plugs','Evidence','','Select a company']]
 $('tiles').innerHTML=info.map(([title,value,unit,label],i)=>{
 if(i===2&&x)return '<div class="tile sparkTile">'+momentumBar(a.company,activeSpark,true)+'</div>'
 return '<button class=tile aria-pressed="'+(tab===i)+'" onclick="choose('+i+')"><span class="line space">'+title+'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="'+icons[i]+'"/></svg></span><span class=value>'+value+' <small>'+unit+'</small></span><small>'+label+'</small></button>'
 }).join('')
 $('decision').innerHTML=''
 $('case').innerHTML=''
 $('panel').innerHTML=[business,earnings,triggers][tab]()
 $('record').innerHTML=x?record():''
}
function choose(i){tab=i;filter='All';render()}
function business(){
 let title='<h2>Business quality</h2><p class=muted>Each rating stands on its own. Spark Plug activity does not change it.</p>'
 if(!a)return title+table('Dimension|Weight|What to judge',groups.map((g,i)=>[g,weights[i]+'%',questions[i]]))
 const reason=a.quality.map(([v,e],i)=>[v,e,i]).filter(r=>r[0]!=null).sort((p,q)=>q[0]-p[0])
 if(reason.length)title+='<ul>'+[...new Set([reason[0],reason.at(-1)])].map(([v,e,i])=>'<li><b>'+groups[i]+' · '+v+'/5</b> '+esc(e)+'</li>').join('')+'</ul>'
 else title+='<p>Independent ratings are missing from this review. Start fresh research to add them.</p>'
 return title+table('Dimension|Rating|Points|Evidence',a.quality.map(([v,e],i)=>[groups[i],v===null?'Not rated':v+'/5<div class=bar><span style="width:'+v*20+'%"></span></div>',fmt(v===null?null:v*weights[i]/50)+' / '+fmt(weights[i]/10),esc(e)||'—']))+'<small>Rated weight '+pct(x.quality.coverage)+' · Score calculated over rated dimensions only.</small>'
}
function earnings(){
 let w=profiles[a?.sector],k=w?.[4].split('|')||['Volume, sales and share','Utilisation and productivity','Pricing and operating margins','ROIC, leverage and cash generation']
 if(!a)return '<h2>Earnings engine</h2>'+table('Cylinder|What to measure',dims.map((d,i)=>[d,k[i]]))
 const cell=(t,i)=>{let r=x[t].parts[i],v=a[t==='now'?'current':'forward'][i];return '<b>'+fmt(r.value)+'</b><br><small>'+(v!==null&&!Array.isArray(v)?'Legacy rating':pct(r.coverage))+'</small>'}
 return '<h2>Earnings engine</h2><p>Current '+fmt(x.now.value)+' / 10 · '+coverage(x.now.coverage)+'<br>Next 12 months '+fmt(x.next.value)+' / 10 · '+coverage(x.next.coverage)+'</p>'+table('Cylinder|Current|Forward|Calculation and assumptions',dims.map((d,i)=>[d+'<br><small>'+ (w?w[i]+'% · ':'')+k[i]+'</small>',cell('now',i),cell('next',i),esc(a.proof[i])+'<details><summary>Components</summary><p>Absolute · History · Peers · Stress</p>'+['current','forward'].map(t=>'<p>'+t+' · '+(Array.isArray(a[t][i])?a[t][i].map(fmt).join(' / '):'No component detail')+'</p>').join('')+'</details>']))+'<p>'+esc(a.research.returns)+'</p>'
}
function plugRows(name){return x.rows.filter(r=>plugGroup[r.s]===name)}
function openPlug(i){
 filter=plugNames[i];tab=2;render()
 $('panel').focus({preventScroll:true})
 $('panel').scrollIntoView({block:'start'})
}
function evidenceText(raw){
 const urls=[]
 const body=raw.replace(/https?:\/\/[^\s<>"']+/gi,u=>{
  try{const url=new URL(u.replace(/[.,;)]+$/,''));urls.push('<a target="_blank" rel="noopener noreferrer" href="'+esc(url.href)+'">'+esc(url.hostname.replace(/^www\./,''))+' ↗</a>');return ' '}catch{return u}
 })
 const [why,...next]=body.split(/;?\s*next check\s*[:·-]?\s*/i)
 return '<p>'+why.trim().split(/([+−-]?₹?\d[\d,]*(?:\.\d+)?%?)/g).map((t,i)=>i%2?'<b>'+esc(t)+'</b>':esc(t)).join('')+'</p>'+(urls.length?'<div class="sources">Source · '+[...new Set(urls)].join(' · ')+'</div>':'')+(next.length?'<small>Next check · '+esc(next.join(' '))+'</small>':'')
}
function triggers(){
 if(!a)return '<h2>Spark Plugs</h2><p>Select a company to see which signals are live, adverse or under watch, with the evidence from its saved review.</p>'
 const name=plugNames.includes(filter)?filter:'Live',rows=plugRows(name)
 return '<h2>'+name+' Spark Plugs'+(x.rated?' · '+rows.length:'')+'</h2><p class=muted>'+esc(a.company)+' · '+esc(a.date)+' · '+x.rated+' of '+x.count+' applicable signals assessed</p>'+
 (rows.length?rows.map(r=>{

 if(r.detail)return sparkResearch(r.detail,activeSpark)
 return '<article class=plugProof><h3>'+esc(r.c)+' · '+esc(r.title)+'</h3>'+evidenceText(r.e)+'</article>'
 }).join(''):'<p>'+(x.rated?'No '+name+' Spark Plugs currently recorded.':'No evidence has been recorded for this assessment yet.')+'</p>')
}
function valuation(){
 let v=a.valuation
 return '<section class=card id=caseBody><div class="line space"><h3>5-year return · 24% hurdle</h3>'+tag(x.hurdle,x.hurdle.startsWith('Base')?'ok':'warn')+'</div><div class=grid>'+x.returns.map((r,i)=>'<div><small>'+['Bear','Base','Bull'][i]+'</small><div class=casevalue>'+pct(r)+'</div>'+(r===null?'Pending':r>=24-1e-8?'Clears hurdle':'Below hurdle')+'</div>').join('')+'</div><details><summary>Price assumptions</summary><p>Starting price ₹'+fmt(v.price)+' · '+esc(v.date)+' · Price CAGR excludes dividends.</p>'+v.basis.map((s,i)=>'<p>'+['Bear','Base','Bull'][i]+' · ₹'+fmt(v.targets[i])+' · '+esc(s||'Assumptions missing')+'</p>').join('')+'</details></section>'
}
function record(){
 const t=a.research,link=(url,n)=>/^https:\/\//i.test(url)?'<a href="'+esc(url)+'" target=_blank rel=noopener>'+esc(n)+'</a>':'Gap'
 const q=a.quarter
 const change=q?'<details class=outer open><summary>Quarter ended '+esc(q.period)+' · changes since '+esc(q.priorDate)+'</summary><p>'+esc(q.summary)+'</p>'+table('Metric|Prior|Current',['Four Cylinder','MACHINE','Forward'].map((name,i)=>[name,fmt(i===1?machineScore(q.priorScores[i]):q.priorScores[i]),fmt([x.now.value,machineScore(x.quality.value),x.next.value][i])]))+'<p>'+link(q.results,'Results')+' · '+esc(q.call)+'</p><p>Next check · '+esc(q.next)+'</p></details>':''
 return change
}
let activeSpark
function display(raw){
 activeSpark=sparkSummary(raw,query||raw.ticker||raw.company)
 if(raw.format===standard){
  const k=normalize(raw.ticker)
  pilotReports[k]={...raw,name:raw.company,symbol:raw.ticker,facts:{},plugs:raw.plugs}
  quarterCaps[k]=raw.quarterCap
  weeklySnapshots[k]=raw.weekly
  a=raw;x=null;tab=tab===3?3:0;render();return
 }
 a=prepare(raw,query);a.sparkSupplement=raw.sparkSupplement;a.quarter=raw.quarter;x=machineView(calc(a))
 if(raw.actionReview){
 const snap=sparkSnapshot(raw)
 for(const r of x.rows)if(raw.actionReview.plugs[r.c]){
  r.detail=snap.rows.find(v=>v.code===r.c)
  r.s=r.detail.status
 }
 x.rated=x.rows.filter(r=>!['Unverified','N/A'].includes(r.s)).length
 }
 render()
}

const params=new URLSearchParams(location.search),start=params.get('company')
async function loadCompany(){
 $('companyPage').hidden=false
 query=nseListingSymbol(start)?'NSE':start
 $('message').textContent='Loading research…'
 try{
  const res=await fetch('/lookup?q='+encodeURIComponent(query),{cache:'no-store'})
  if(!res.ok)throw Error()
  const v=await res.json()
  if(!v.remote){$('message').textContent='Research is pending for this company.';return}
 const sector=routes[v.grouping?.id]||params.get('sector'),bucket=v.grouping?.label||params.get('bucket')
 if(routes.includes(sector)&&bucket){
  $('back').href='./#'+sector+'/b-'+encodeURIComponent(bucket)
  $('back').textContent='← '+sectors[routes.indexOf(sector)]+' / '+bucket
 }
  if(params.get('from')==='super20'){$('back').href='./#super20';$('back').textContent='← Super 20'}
  tab=params.get('view')==='business'?3:0
  if(params.get('from')==='dhanwantari'){$('back').href='./#dhanwantari';$('back').textContent='← Dhanwantari'}
  if(params.get('from')==='winner'){$('back').href='./#winner';$('back').textContent='← Winner Portfolio'}
  display(v)
  if(/^[0-3]$/.test(params.get('spark')||'')){
   const origin=params.get('origin')||''
   if(!origin||origin.startsWith('#')){
    $('back').textContent='← Back to '+(origin==='#super20'?'Super 20':origin==='#winner'?'Winner Portfolio':origin==='#business'?'Portfolio Universe':'companies')
    $('back').href='./'+origin
    if(document.referrer&&new URL(document.referrer).origin===location.origin&&history.length>1)
     $('back').onclick=e=>{e.preventDefault();history.back()}
   }
   showSpark(Number(params.get('spark')))
  }
  $('message').textContent=''
 }catch{$('message').textContent='Unable to load research. Please check your sign-in and reload.'}
}
