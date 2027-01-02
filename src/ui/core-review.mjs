import {action} from '../domain/technical/core-monthly.mjs'

// The hosted view decorates the existing Sparks, FIRE and VALUE renderers last.
function install(decide){
 if(typeof renderWinners!=='function')return
 const base=renderWinners,weights=[2,1.5,1,.5]
 let state,busy=false,notice='Loading positions…',setup=false
 // Preserve original ranks. Held rows outside the current ranking follow the ranked list.
 const ranked=buildGrowthPortfolio
 buildGrowthPortfolio=function(){
  const rows=ranked()
  if(!state)return rows
  const seen=new Set(rows.map(r=>r.ticker))
  for(const r of savedRows){
   const ticker=r.research?.ticker||r.ticker
   if(!state.positions[ticker]?.count||seen.has(ticker))continue
   rows.push({...r,ticker,ipr:null,sectorName:sectors[r.sector]||'',cap:capOf(r),stage:snapshot(r)?.stage||null})
   seen.add(ticker)
  }
  return rows
 }
 const api=async data=>{
  const response=await fetch('/core/review',data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{cache:'no-store'})
  const result=await response.json()
  if(!response.ok)throw Error(result.message||'Review unavailable')
  return result
 }
 const grid=()=>document.querySelector('#cards .winGrid')
 function redraw(){
  if(!grid())return
  const left=grid().querySelector('.tableScroller')?.scrollLeft||0
  showRanks()
  const scroller=grid()?.querySelector('.tableScroller')
  if(scroller)scroller.scrollLeft=left
 }
 function button(label,fn){
  const b=document.createElement('button')
  b.type='button';b.textContent=label;b.onclick=fn
  return b
 }
 async function record(ticker,count,mode){
  if(busy||!state)return
  const prompt={correct:'Undo the last recorded tranche',close:'Clear all tranches after a confirmed exit',initial:'Set prior holdings through T'+count,record:'Record T'+count+' as purchased this month'}
  if(!confirm(ticker+' • '+prompt[mode]+'? No trade will be placed.'))return
  busy=true
  try{
   state=await api({ticker,count,mode,revision:state.revision,cycle:state.clock.cycle})
   notice=ticker+' saved'
  }catch(e){
   notice=e.message+' Check saved positions before retrying.'
   state=await api().catch(()=>null)
   alert(notice)
  }finally{busy=false;redraw()}
 }
 async function refresh(){
  if(!state||busy)return
  const {clock}=state
  const missing=buildGrowthPortfolio().filter(r=>!_getMonthSig(clock.key,r.ticker)?.status)
  if(!missing.length)return alert('All monthly readings are present.')
  if(!confirm('Run Dhanvantari 1.0 for '+missing.length+' missing readings for '+clock.closed+'? Existing dots are preserved.'))return
  busy=true
  const failed=[]
  for(const [i,r] of missing.entries()){
   notice='Checking '+(i+1)+' / '+missing.length+' · '+r.ticker
   const msg=grid()?.querySelector('.coreNotice')
   if(msg)msg.textContent=notice
   try{await api({mode:'refresh',cycle:clock.cycle,ticker:r.ticker,company:r.company,market:chartSymbol(r)})}
   catch(e){failed.push(r.ticker+' · '+e.message)}
  }
  const summary=(missing.length-failed.length)+' saved · '+failed.length+' unavailable. '+failed.join(' / ')
  busy=false
  if(missing.length===failed.length){notice=summary;redraw();return}
  sessionStorage.setItem('core-run-result',summary)
  location.reload()
 }
 function decorate(){
  const root=grid(),head=root?.querySelector('.tableHead')
  if(!head||!head.querySelector('.valueSort')||root.classList.contains('monthlyCore'))return
  const stage=head.querySelector('[onclick*="stageIntel"]')
  if(!stage)return
  root.classList.add('monthlyCore')
  for(const id of ['bq','bp','battr'])head.querySelector('[onclick*="'+id+'"]')?.remove()
  head.querySelector('.technicalBand').textContent='Tranches · Monthly Pulse'
  const clock=state?.clock
  for(const [i,w] of weights.entries()){
   const label=document.createElement('span')
   label.innerHTML='<strong>T'+(i+1)+'</strong><span class="method">'+w+'%</span>'
   stage.before(label)
  }
  const actionHead=document.createElement('span')
  actionHead.innerHTML='<strong>'+(clock?.label||'')+' Action</strong>'
  stage.replaceWith(actionHead)
  const tools=document.createElement('div')
  tools.className='coreTools'
  const msg=document.createElement('small')
  msg.className='coreNotice';msg.role='status'
  msg.style.overflowWrap='anywhere'
  msg.textContent=notice||(setup?'Setup · select the last tranche held before this month':clock?.open?'One purchase per company this month':'Outside the first week')
  const info=document.createElement('details')
  info.innerHTML='<summary>Value ⓘ</summary><p><b>VALUE</b> · Model growth exceeds price-implied growth by at least 5 percentage points and fair value covers the price.<br><b>GARP</b> · Growth at a reasonable price. All remaining cases between the model’s VALUE and PREMIUM tests.<br><b>PREMIUM</b> · Implied growth exceeds model growth by at least 5 percentage points. Fair value is an estimate, not a separate rating.</p>'
  tools.append(info)
  if(state){
   tools.append(button(setup?'Finish setup':'Set prior holdings',()=>{setup=!setup;notice='';redraw()}))
   if(clock.closed>='2026-12')tools.append(button('Run '+clock.closed+' · missing only',refresh))
  }
  tools.append(msg)
  root.querySelector('header').after(tools)
  const eligible=new Set(ranked().map(r=>r.ticker))
  for(const row of root.querySelectorAll('table.compact tbody tr')){
   if(row.cells.length===1){row.cells[0].colSpan=15;continue}
   if(row.cells.length!==14)continue
   const t=row.dataset.coreTicker
   const pos=state?.positions[t],n=pos?.count||0
   const signal=clock&&_getMonthSig(clock.key,t)?.status
   const result=clock?decide(!eligible.has(t)&&signal==='Add'?'Hold':signal,n,pos?.used===clock.cycle,clock.open):''
   for(const col of [10,5,4,3])row.deleteCell(col)
   for(let i=1;i<=4;i++){
    const cell=row.insertCell(6+i)
    cell.dataset.label='T'+i+' · '+weights[i-1]+'%'
    const box=document.createElement('input')
    box.type='checkbox';box.checked=i<=n
    const initial=setup&&!pos
    box.disabled=!state||busy||!t||(setup?!initial:i!==n&&!(i===n+1&&['BUY','ADD'].includes(result)))
    box.setAttribute('aria-label',t+' T'+i+' '+weights[i-1]+'%')
    box.title=initial?'Set existing holdings through T'+i:i===n?'Correct last tranche':'T'+i+' · '+weights[i-1]+'%'
    box.onclick=e=>{
     e.preventDefault()
     record(t,initial?i:i===n?n-1:i,initial?'initial':i===n?'correct':'record')
    }
    cell.append(box)
   }
   const cell=row.insertCell(11)
   cell.dataset.label=actionHead.textContent
   if(result){
    const label=document.createElement('strong')
    label.className='coreAction '+result.split(' ')[0]
    label.textContent=result
    label.title=pos?.used===clock.cycle&&result==='HOLD'?'Recorded this month':result==='ADD'?'Check the price against your last purchase before adding':result
    cell.append(label)
    if(result==='EXIT'&&n)cell.append(button('Closed',()=>record(t,0,'close')))
   }else cell.title='No confirmed monthly reading'
  }
 }
 renderWinners=function(...args){base(...args);decorate()}
 decorate()
 api().then(data=>{state=data;notice=sessionStorage.getItem('core-run-result')||'';sessionStorage.removeItem('core-run-result');redraw()}).catch(()=>{notice='Positions unavailable · reload to retry';redraw()})
 setInterval(()=>{
  if(state&&!busy&&grid()&&!document.hidden&&new Date(Date.now()+19800000).toISOString().slice(0,10)!==state.clock.date){
   api().then(next=>{if(next.clock.date!==state.clock.date)location.reload()}).catch(()=>{})
  }
 },60000)
 // Refresh calendar and positions when a tab returns after a monthly boundary.
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&!busy&&state&&grid()){
   api().then(data=>{
    if(data.clock.date!==state.clock.date)location.reload()
    else if(data.revision!==state.revision){state=data;redraw()}
   }).catch(()=>{})
  }
 })
}
export const coreUI=`<style>
.winnerPage #cards .winGrid.monthlyCore{--cols:52px 140px 72px 90px 60px 90px 48px repeat(4,52px) 118px repeat(3,90px)}
.winnerPage #cards .winGrid.monthlyCore .tableHead .quarterBand{grid-column:span 3}
.winnerPage #cards .winGrid.monthlyCore .tableHead .technicalBand{grid-column:span 8}
.monthlyCore input[type=checkbox]{width:17px;height:17px;min-width:0;accent-color:#166858;cursor:pointer}
.monthlyCore input:disabled{cursor:default}
.coreTools{display:flex;gap:10px;align-items:center;flex-wrap:wrap;background:#f4f8fc;padding:8px 15px;color:#1b4568;font-size:13px}
.coreTools summary{cursor:pointer;font-weight:700}
.coreTools button,.monthlyCore td button:not(.spBar button){font-size:12px}
.coreTools button{padding:5px 9px;border-radius:8px;background:white;border:1px solid #bfd2e3;color:#15436a}
.coreAction{font:700 11px system-ui;white-space:nowrap;color:#1a5599}
.coreAction:before{content:'';display:inline-block;width:10px;height:10px;border-radius:50%;background:currentColor;margin-right:5px}
.coreAction.BUY{color:#08754b}.coreAction.ADD{color:#bc5000}.coreAction.ADD:before{background:#f58a18}.coreAction.EXIT{color:#bc283a}
</style><script>(${install.toString()})(${action.toString()})</script>`
