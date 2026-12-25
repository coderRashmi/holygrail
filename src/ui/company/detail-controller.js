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
