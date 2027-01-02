import {plans} from '../domain/portfolio/core-book.mjs'
function install(plans){
 if(typeof renderWinners!=='function')return
 const base=renderWinners,rankPage=showRanks,grid=()=>document.querySelector('#cards .winGrid')
 const mine=()=>location.hash==='#portfolio'
 const current=()=>state.portfolios.find(p=>p.id===state.selected)
 const drafts=new Map()
 let state,busy=false,notice='Loading portfolios…',pending=false
 const node=(tag,cls='',text='')=>{
  const el=document.createElement(tag);el.className=cls;el.textContent=text;return el
 }
 function button(label,fn,cls=''){
  const b=node('button',cls,label);b.type='button';b.onclick=fn;return b
 }
 const format=v=>v==null?'—':v.toLocaleString('en-IN',{maximumFractionDigits:2})
 const money=v=>v==null?'—':'₹'+format(v)
 const dateTitle=m=>new Date(m+'-01T00:00:00Z').toLocaleDateString('en-IN',{month:'short',year:'numeric',timeZone:'UTC'})
 const api=async(data,url='/core/portfolios')=>{
  const res=await fetch(url,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{cache:'no-store'})
  const result=await res.json()
  if(!res.ok)throw Error(result.message||'Unable to save. Reload and try again.')
  return result
 }
 function redraw(){
  if(start||(!mine()&&location.hash!=='#winner'))return
  const left=document.querySelector('#cards .tableScroller')?.scrollLeft||0
  showRanks()
  const scroller=document.querySelector('#cards .tableScroller')
  if(scroller)scroller.scrollLeft=left
 }
 async function load(){
  if(pending||busy||start)return
  pending=true
  try{
   const result=await api()
   if(state&&state.clock.cycle!==result.clock.cycle)return location.reload()
   if(state?.selected!==result.selected)drafts.clear()
   state=result
   notice=sessionStorage.getItem('core-run-result')||''
   sessionStorage.removeItem('core-run-result')
  }catch{notice='Could not load portfolios. Reload to retry.'}
  finally{pending=false;redraw()}
 }
 async function save(payload,redirect=false){
  if(busy||pending||!state)throw Error('Please wait for the current request.')
  busy=true
  try{
   const old=state.selected
   state=await api({...payload,revision:state.revision,id:payload.id||old,cycle:state.clock.cycle})
   if(old!==state.selected||payload.mode==='include')drafts.clear()
   notice='Saved · '+current().name
   if(redirect)location.hash='portfolio'
   redraw()
  }finally{busy=false}
 }
 function popup(title,subtitle,fields,submit,handler){
  const d=node('dialog','bookDialog'),form=node('form')
  const error=node('div','bookWarning'),entries={}
  form.append(node('h2','',title),node('p','',subtitle))
  for(const [key,label,value,type='text',max] of fields){
   const wrap=node('label','',label)
   const input=node('input')
   input.type=type;input.required=true;input.value=value??''
   if(type==='number'){input.min=key==='qty'||key==='steps'?1:0.01;input.step=key==='qty'||key==='steps'?1:.01}
   if(type==='text')input.maxLength=60
   if(max)input.max=max
   wrap.append(input);form.append(wrap);entries[key]=input
  }
  const foot=node('div','bookFoot'),ok=node('button','primary',submit)
  ok.type='submit';foot.append(button('Cancel',()=>d.close()),ok)
  form.append(error,foot)
  const id=state.selected,rev=state.revision
  form.onsubmit=async e=>{
   e.preventDefault();ok.disabled=true
   try{
    if(state.selected!==id||rev!==state.revision)throw Error('Portfolio changed. Reopen this form.')
    await handler(Object.fromEntries(Object.entries(entries).map(([k,i])=>[k,i.type==='number'?i.valueAsNumber:i.value])))
    d.close()
   }catch(err){error.textContent=err.message;ok.disabled=false}
  }
  d.append(form);document.body.append(d);d.onclose=()=>d.remove();d.showModal()
  return entries
 }
 function editBook(create){
  const p=current()
  popup(create?'New portfolio':'Portfolio settings','Capital determines the planned rupee amount of each tranche.',
   [['name','Portfolio name',create?'':p.name],['capital','Portfolio capital (₹)',p.capital,'number']],create?'Create portfolio':'Save',x=>save({...x,mode:create?'create':'settings'}))
 }
 function toolbar(){
  const tools=node('div','coreTools')
  if(state){
   const select=node('select')
   select.setAttribute('aria-label','Active portfolio')
   for(const p of state.portfolios)select.add(new Option(p.name,p.id,false,p.id===state.selected))
   select.onchange=async()=>{
    if(drafts.size&&!confirm('Discard unsaved selections and change portfolios?')){select.value=state.selected;return}
    try{await save({mode:'select',id:select.value})}catch(e){select.value=state.selected;alert(e.message)}
   }
   tools.append(select,button('+ New portfolio',()=>editBook(true)))
   if(mine())tools.append(button('Settings',()=>editBook(false)),button('Select stocks',()=>location.hash='winner','primary'))
   else{
    const add=button('',async()=>{
     if(!drafts.size){location.hash='portfolio';return}
     if([...drafts.values()].some(x=>!x))return alert('Choose P or L for each checked stock.')
     try{await save({mode:'include',picks:[...drafts].map(([ticker,plan])=>({ticker,plan}))},true)}catch(e){alert(e.message)}
    },'primary batch')
    tools.append(add)
    const info=node('details')
    info.innerHTML='<summary>Value ⓘ</summary><p><b>VALUE</b> · Model growth exceeds implied growth by at least 5 percentage points and fair value covers price. <b>PREMIUM</b> · Implied growth exceeds model growth by at least 5 points. <b>GARP</b> · Growth at a reasonable price, covering remaining cases. Fair value is an estimate.</p>'
    tools.append(info,button('Run '+state.clock.closed+' · missing only',refresh))
   }
  }
  if(!mine())tools.append(node('small','','P · Pyramid   /   L · Linear'))
  tools.append(node('small','coreNotice',notice))
  return tools
 }
 function updateBatch(){
  const b=document.querySelector('.coreTools .batch')
  if(b)b.textContent=drafts.size?'Add '+drafts.size+' & view portfolio →':'View portfolio →'
 }
 function universe(){
  const rows=buildGrowthPortfolio().slice(),seen=new Set(rows.map(r=>r.ticker))
  for(const r of savedRows){
   const ticker=r.research?.ticker||r.ticker
   if(state.tracked.includes(ticker)&&!seen.has(ticker)){rows.push({...r,ticker});seen.add(ticker)}
  }
  return rows
 }
 async function refresh(){
  if(!state||busy)return
  const {clock}=state
  const missing=universe().filter(r=>!_getMonthSig(clock.key,r.ticker)?.status)
  if(!missing.length)return alert('All monthly readings are present.')
  if(!confirm('Run Dhanvantari 1.0 for '+missing.length+' missing readings for '+clock.closed+'? Existing dots are preserved.'))return
  busy=true
  const failed=[]
  for(const [i,r] of missing.entries()){
   notice='Checking '+(i+1)+' / '+missing.length+' · '+r.ticker
   const msg=grid()?.querySelector('.coreNotice')
   if(msg)msg.textContent=notice
   try{await api({mode:'refresh',cycle:clock.cycle,ticker:r.ticker,company:r.company,market:chartSymbol(r)},'/core/review')}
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
  if(!head?.querySelector('.valueSort')||root.classList.contains('monthlyCore'))return
  root.classList.add('monthlyCore')
  for(const id of ['bq','bp','battr','qoq'])head.querySelector('[onclick*="'+id+'"]')?.remove()
  head.querySelector('.qoqBand').textContent='Tranching'
  const stage=head.querySelector('[onclick*="stageIntel"]')
  const label=node('span','','P / L')
  label.title='Pyramid / Linear'
  stage?.replaceWith(label)
  root.querySelector('header').after(toolbar())
  const held=new Map(state?.rows.map(r=>[r.ticker,r]))
  for(const row of root.querySelectorAll('table.compact tbody tr')){
   if(row.cells.length===1){row.cells[0].colSpan=10;continue}
   if(row.cells.length!==14)continue
   for(const col of [10,9,5,4,3])row.deleteCell(col)
   const t=row.dataset.coreTicker,existing=held.get(t)
   const cell=row.insertCell(6),group=node('div','pickGroup')
   cell.dataset.label='Tranching'
   const box=node('input');box.type='checkbox';box.checked=!!existing||drafts.has(t)
   box.disabled=!!existing||!state;box.setAttribute('aria-label','Select '+t)
   group.append(box)
   const options=[]
   for(const key of ['P','L']){
    const wrap=node('label'),radio=node('input')
    radio.type='radio';radio.name='plan-'+t;radio.value=key
    radio.checked=(existing?.plan||drafts.get(t))===key;radio.disabled=box.disabled
    wrap.title=key==='P'?'Pyramid · 2%, 1.5%, 1%, 0.5%':'Linear · five equal 1% tranches'
    radio.setAttribute('aria-label',t+' '+(key==='P'?'Pyramid':'Linear'))
    radio.onchange=()=>{box.checked=true;drafts.set(t,key);updateBatch()}
    wrap.append(radio,key);options.push(radio);group.append(wrap)
   }
   box.onchange=()=>{
    if(box.checked)drafts.set(t,null)
    else{drafts.delete(t);options.forEach(r=>r.checked=false)}
    updateBatch()
   }
   cell.append(group)
  }
  updateBatch()
 }
 function purchase(r,opening){
  const steps=plans[r.plan].length,t=r.ticker
  const fields=opening?[['steps','Completed tranches',r.count||1,'number',steps],['price','Average buy price (₹)',null,'number'],['qty','Total shares',null,'number'],['last','Last buy price (₹)',null,'number'],['date','Last purchase date','','date',state.clock.date]]:
   [['price','Buy price per share (₹)',null,'number'],['qty','Shares purchased',null,'number'],['date','Purchase date',state.clock.date,'date',state.clock.date]]
  const inputs=popup(t+(opening?' · Opening balance':' · T'+(r.count+1)),opening?'Use your actual broker balance. This is a starting record.':'Planned '+money(r.planned)+'. Confirm the executed quantity. This records a purchase only.',fields,'Save purchase',data=>save({...data,ticker:t,mode:opening?'opening':'purchase'}))
  if(opening){
   inputs.price.oninput=()=>{if(inputs.steps.value==='1')inputs.last.value=inputs.price.value}
  }else{
   let manual=false
   inputs.qty.oninput=()=>manual=true
   inputs.price.oninput=()=>{if(!manual)inputs.qty.value=inputs.price.valueAsNumber>0?Math.floor(r.planned/inputs.price.valueAsNumber):''}
  }
 }
 function manage(r){
  const t=r.ticker,d=node('dialog','bookDialog'),body=node('div','manageBook')
  body.append(node('h2','',t+' · '+(r.plan==='P'?'Pyramid':'Linear')),node('p','',r.reason))
  const item=(text,fn)=>body.append(button(text,()=>{d.close();fn()}))
  if(!r.count||r.legacy)item('Enter opening balance',()=>purchase(r,true))
  if(!r.count||r.legacy)item('Switch to '+(r.plan==='P'?'Linear':'Pyramid'),async()=>{
   try{await save({mode:'include',picks:[{ticker:t,plan:r.plan==='P'?'L':'P'}]})}catch(e){alert(e.message)}
  })
  item('Enter '+dateTitle(state.clock.closed)+' close',()=>popup(t+' · Monthly close','Use the final session of '+dateTitle(state.clock.closed)+'. This override applies only to this portfolio and month.',[['price','Close (₹)',r.close,'number']],'Save close',data=>save({...data,ticker:t,mode:'price'})))
  const confirmChange=(mode,title,detail)=>popup(title,detail,[],'Confirm',()=>save({mode,ticker:t,confirmed:true}))
  if(r.qty)item('Correct last entry',()=>confirmChange('undo','Undo last entry for '+t+'?','Remove the last purchase or opening balance and recalculate the position. The history retains this correction.'))
  if(r.count)item('Confirm full exit',()=>confirmChange('close','Has '+t+' been fully sold?','Only confirm after selling all shares. The position leaves this portfolio and its history is retained. No order is placed.'))
  else item('Remove selection',()=>confirmChange('remove','Remove '+t+'?','This releases its slot in this portfolio.'))
  body.append(button('Cancel',()=>d.close()))
  d.append(body);document.body.append(d);d.onclose=()=>d.remove();d.showModal()
 }
 function myPage(){
  $('rankingPage').className='winnerPage personalCore'
  $('pageTitle').textContent='My Portfolio'
  $('selection').textContent=''
  $('modes').replaceChildren()
  $('rankStatus').textContent=''
  const root=node('section','myBook')
  $('cards').replaceChildren(root)
  root.append(toolbar())
  if(!state)return
  const {stats,limits,rows,clock}=state
  const summary=node('div','bookStats')
  for(const [k,v] of [['Portfolio capital',money(current().capital)],['Selected',stats.slots+' / '+limits.slots],['Held',stats.held],['Fully built',stats.full+' / '+limits.full]]){
   const card=node('div');card.append(node('small','',k),node('strong','',v));summary.append(card)
  }
  root.append(summary)
  if(stats.slots>limits.warn)root.append(node('p','bookWarning','* Reduce the zoo · '+stats.slots+' stocks selected. Review your core before adding more.'))
  const scroller=node('div','tableScroller'),table=node('table','bookTable'),head=table.createTHead().insertRow()
  for(const col of ['Stock','Plan','T1','T2','T3','T4','T5','Avg buy','Last buy',dateTitle(clock.closed)+' close','Gain',clock.label+' Action',''])head.append(node('th','',col))
  const body=table.createTBody()
  for(const r of rows){
   const tr=body.insertRow(),t=r.ticker
   const symbol=tr.insertCell()
   symbol.append(button(t,()=>manage(r),'stockButton'),node('small','',r.legacy?'Opening details needed':r.qty?format(r.qty)+' shares':'No purchases'))
   tr.insertCell().textContent=r.plan
   for(let i=1;i<=5;i++){
    const cell=tr.insertCell(),box=node('input')
    const weight=plans[r.plan][i-1]
    box.type='checkbox';box.checked=i<=r.count
    box.disabled=!weight||i!==r.count+1||!['BUY','ADD'].includes(r.action)
    box.title=weight?'T'+i+' · '+weight+'%':'Pyramid ends at T4'
    box.setAttribute('aria-label',t+' '+box.title)
    if(!weight)cell.className='unused'
    box.onclick=e=>{e.preventDefault();purchase(r,false)}
    cell.append(box)
   }
   tr.insertCell().textContent=money(r.average)
   tr.insertCell().textContent=money(r.last)
   tr.insertCell().textContent=money(r.close)
   tr.insertCell().textContent=r.average&&r.close?((r.close/r.average-1)*100).toFixed(1)+'%':'—'
   const a=tr.insertCell(),label=button(r.action,()=>['BUY','ADD'].includes(r.action)?purchase(r,false):manage(r),'coreAction '+r.action.split(' ')[0])
   label.title=r.reason;a.append(label)
   if(r.action==='VERIFY'||r.action==='HOLD')a.append(node('small','',r.reason))
   tr.insertCell().append(button(r.count?'Manage':'Set up',()=>manage(r)))
  }
  scroller.append(table)
  if(rows.length)root.append(scroller)
  else root.append(node('p','bookHint','Choose Select stocks to add companies to this portfolio.'))
  root.append(node('p','bookHint','P · Pyramid 2% / 1.5% / 1% / 0.5%     ·     L · Linear 1% × 5     ·     Review window 1–7 IST. Use Set up for existing holdings.'))
  const history=node('details','bookHistory')
  history.append(node('summary','','Activity · '+state.history.length))
  for(const e of state.history){
   const text=[new Date(e.at).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'}),e.mode,e.ticker||e.picks?.map(x=>x.ticker+' ('+x.plan+')').join(', '),e.lot?e.lot.date+' · '+format(e.lot.qty)+' shares × '+money(e.lot.price):e.price?money(e.price):'',e.action].filter(Boolean).join(' · ')
   history.append(node('p','',text))
  }
  root.append(history)
 }
 renderWinners=function(...args){base(...args);decorate()}
 showRanks=function(...args){return mine()&&!start?myPage():rankPage(...args)}
 const link=node('a','superLink')
 link.href='./#portfolio';link.setAttribute('aria-label','My Portfolio')
 link.append('▤',node('span','superLinkText',' My Portfolio'))
 document.querySelector('.portfolioNav')?.append(link)
 window.addEventListener('hashchange',()=>{if(mine()||location.hash==='#winner')load()})
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!document.querySelector('.bookDialog')&&(mine()||grid()))load()})
 setInterval(()=>{if(state&&!busy&&!document.hidden&&(mine()||grid())&&new Date(Date.now()+19800000).toISOString().slice(0,10)!==state.clock.date)load()},60000)
 if(!start){if(mine())myPage();else decorate();load()}
}
export const coreUI=`<style>
.winnerPage #cards .winGrid.monthlyCore{--cols:52px 140px 72px 90px 60px 90px 144px repeat(3,90px)}
.winnerPage #cards .winGrid.monthlyCore .tableHead .quarterBand,.winnerPage #cards .winGrid.monthlyCore .tableHead .technicalBand{grid-column:span 3}
.winnerPage #cards .winGrid.monthlyCore :is(.tableHead,table.compact){min-width:918px}
.pickGroup,.pickGroup label,.coreTools,.bookFoot{display:flex;align-items:center;gap:8px}
.pickGroup label{gap:3px;font-size:13px;font-weight:700;cursor:pointer}
.pickGroup input,.bookTable input{margin:0;width:16px;min-width:0;height:16px;accent-color:#11675e;cursor:pointer}
.coreTools{flex-wrap:wrap;padding:12px 15px;background:#f0f6fd;color:#1b4568;font-size:13px}
.coreTools select{max-width:250px}
.coreTools summary,.bookHistory summary{cursor:pointer;font-weight:700}
.coreTools button,.coreTools select,.bookDialog button,.myBook button,.bookDialog input{padding:8px 11px;border-radius:8px;background:white;border:1px solid #bfd2e3;color:#15436a;font:600 13px system-ui;cursor:pointer}
.coreTools button.primary,.bookDialog button.primary{background:#11675e;color:white;border-color:#11675e}
.myBook{background:white;border:1px solid #cfdeee;border-radius:14px;overflow:hidden;margin:18px 0;color:#183653}
.personalCore #capLabel,.personalCore #sectorTabs{display:none}
.bookStats{display:grid;grid-template-columns:repeat(auto-fit,minmax(148px,1fr));padding:16px;gap:14px}
.bookStats small,.bookTable small{display:block;font-size:12px;color:#516b83}
.bookStats strong{display:block;font-size:21px;margin-top:3px}
.bookWarning{background:#fff1d8;color:#873a07;padding:10px 16px;font-weight:600}
.bookWarning:empty{display:none}
.myBook .bookTable{display:table;width:100%;min-width:1020px;font:14px system-ui;border-collapse:collapse;text-align:center}
.myBook .bookTable :is(th,td){padding:12px 6px;border:0;border-bottom:1px solid #e3ebf4;vertical-align:middle;text-align:center;white-space:nowrap;background:white;color:#1b3957}
.myBook .bookTable th{background:#163c61;color:white;font-size:12px}
.myBook .bookTable :is(th,td):first-child{position:sticky;left:0;text-align:left;padding-left:13px;z-index:1}
.myBook .bookTable td.unused{background:#edf1f6}
.bookTable small{max-width:155px;white-space:normal}
.myBook button.stockButton,.myBook button.coreAction{background:none;border:none;padding:3px;font-weight:750}
.myBook button.coreAction{font-size:12px;color:#2158a3}
.coreAction:before{content:'';display:inline-block;width:10px;height:10px;border-radius:50%;background:currentColor;margin-right:5px}
.myBook .coreAction.BUY{color:#08754b}.myBook .coreAction.ADD{color:#b44e06}.coreAction.ADD:before{background:#f58a18}.myBook .coreAction.EXIT,.myBook .coreAction.AVOID{color:#bc283a}.myBook .coreAction.VERIFY{color:#596977}
.bookHint,.bookHistory{padding:12px 16px;font-size:13px;color:#465f78}
.bookDialog{width:min(420px,94vw);border:0;border-radius:16px;padding:22px;box-shadow:0 16px 60px #10233d44;color:#183653}
.bookDialog::backdrop{background:#10233d66}
.bookDialog :is(form,.manageBook){display:grid;gap:12px}
.bookDialog :is(p,h2){margin:0}.bookDialog p{font-size:14px;line-height:1.5}
.bookDialog label{display:grid;gap:4px;font-size:13px;font-weight:650}
.bookDialog input{cursor:text;width:100%;box-sizing:border-box}.bookFoot{justify-content:flex-end}
@media(max-width:700px){.myBook .bookTable tbody{display:table-row-group}.myBook .bookTable tr{display:table-row}.myBook .bookTable td{display:table-cell}.myBook .bookTable thead{display:table-header-group}}
</style><script>(${install.toString()})(${JSON.stringify(plans)})</script>`
