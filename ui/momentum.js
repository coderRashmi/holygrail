const sparkTitle='Live / Adverse / Watch Spark Plugs'
const sparkLabels=plugNames.slice(0,3)
const sparkLegend='<span class="spLegend">'+sparkLabels.map((s,i)=>'<span><i class="sp'+i+'"></i>'+s+' Spark Plugs</span>').join('')+'</span>'
function momentumBar(company,ref,detail=false){
 const heading=detail?'<strong>'+sparkTitle+'</strong>'+sparkLegend:''
 if(!ref)return heading+'Not Assessed'
 const {counts,date,period,key}=ref,total=counts.reduce((a,b)=>a+b,0)
 const attrs=' data-key="'+encodeURIComponent(key)+'" data-version="'+encodeURIComponent(JSON.stringify([date,period,counts]))+'"'
 const buttons=counts.map((n,i)=>'<button type="button" class="sp'+i+(n?'':' spZero')+'" style="flex:'+n+' 1 0" aria-label="'+esc(company+' · '+sparkLabels[i]+' Spark Plugs · '+n)+'" onclick="sparkOpen(this,'+i+')">'+n+'</button>').join('')
 return heading+'<div class="spWrap"'+attrs+'>'+(total?'<div class="spBar">'+buttons+'</div>':(ref.actionOnly?'3 Neutral':ref.neutral===21?'21 Neutral':'Not Assessed'))+'<button class="spDate" onclick="sparkOpen(this,3)" aria-label="Quarterly comparison and assessment history">'+esc([ref.actionOnly?'A1–A3 only':'',period,date].filter(Boolean).join(' · ')||'History')+(detail&&ref.neutral!=null?' · Neutral '+ref.neutral:'')+' ↗</button></div>'
}
function sparkCompare(now,old){
 if(!old)return '<p>No approved assessment available for the previous quarter.</p>'
 const line=(label,values)=>'<tr><th>'+esc(label)+'</th>'+values.map(n=>'<td>'+n+'</td>').join('')+'</tr>'
 const changes=now.rows.map((r,i)=>({...r,before:old.rows[i].status}))
 const groups=[['Newly activated',r=>r.status==='Live'&&r.before!=='Live'],['Deactivated',r=>r.before==='Live'&&r.status!=='Live'],['Other transitions',r=>r.status!==r.before&&r.status!=='Live'&&r.before!=='Live'],['Unchanged',r=>r.status===r.before]]
 return '<table><tr><th>Quarter</th><th>Live</th><th>Adverse</th><th>Watch</th></tr>'+line(old.period,old.counts)+line(now.period,now.counts)+line('Change',now.counts.map((n,i)=>n>old.counts[i]?'+'+(n-old.counts[i]):n-old.counts[i]))+'</table>'+groups.map(([name,test])=>{
  const list=changes.filter(test)
  return '<details><summary>'+name+' · '+list.length+'</summary>'+list.map(r=>'<p>'+esc(r.code+' · '+r.title+' — '+r.before+(r.before===r.status?'':' → '+r.status))+'</p>').join('')+'</details>'
 }).join('')
}
function sparkResearch(r,s,old){
 const previous=old?.rows.find(p=>p.code===r.code)
 const links=r.links.filter(a=>/^https?:\/\//.test(a[1])).map(([name,url])=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+' ↗</a>').join(' · ')
 return '<article><h3>'+esc(r.code+' · '+r.title)+'</h3><p>'+esc(r.meaning||'')+'</p><b>Reason and supporting evidence</b>'+'<ul>'+String(r.proof||'Not recorded').split('|').map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>'+(links?'<p>Sources · '+links+'</p>':'')+'<p>Expected impact · '+esc(r.impact||'Not separately recorded')+'<br>Materiality · '+esc(r.severity||'Not separately rated')+'</p><small>'+esc([s.date,r.status,previous?'Previously '+previous.status:''].filter(Boolean).join(' · '))+'</small></article>'
}
function sparkOpen(button,index){
 const wrap=button.closest('.spWrap')
 if(!button.closest('#tiles')){
  const row=savedRows.find(r=>r.spark?.key===decodeURIComponent(wrap.dataset.key))
  if(row?.spark?.actionOnly)return openPartial(row,index)
  const url=row?companyLink(row).replaceAll('&amp;','&'):'?company='+wrap.dataset.key
  history.replaceState({...history.state,sparkReturn:{sortKey,ascending,flat,universeFlat,cap:$('capFilter').value,search:$('lookup').value,y:window.scrollY,hash:location.hash}},'')
  location.assign(url+'&spark='+index+'&origin='+encodeURIComponent(location.hash))
  return
 }
 return showSpark(index)
}
async function showSpark(index){
 filter=sparkLabels[index]||'History'
 tab=2
 render()
 const body=$('panel')
 if(index===3)body.innerHTML='<h2>Quarterly history</h2>'
 const extra=document.createElement('div')
 extra.className='sparkHistory'
 extra.textContent='Loading quarterly history…'
 body.append(extra)
 const wrap=$('tiles').querySelector('.spWrap')
 const selected=wrap.querySelectorAll('button')[index]
 selected?.setAttribute('aria-pressed','true')
 selected?.focus({preventScroll:true})
 try{
  const res=await fetch('/spark-history?q='+wrap.dataset.key,{cache:'no-store'})
  if(!res.ok)throw Error()
  const {current:s,history,reviews}=await res.json()
  if(JSON.stringify([s.date,s.period,s.counts])!==decodeURIComponent(wrap.dataset.version)){extra.textContent='Refresh to see the latest assessment.';return}
  const old=history.find(v=>sparkIndex(v.period)===sparkIndex(s.period)-1)
  const list=s.rows.filter(r=>index===3?r.status==='Neutral':r.status===sparkLabels[index])
  if(index!==3&&extra.isConnected)body.querySelectorAll('article').forEach((card,i)=>{
   const r=list[i]
   if(!r)return
   const previous=old?.rows.find(p=>p.code===r.code)
   const note=document.createElement('p')
   note.className='pnote'
   note.textContent=[s.date,previous?'Previously '+previous.status:'',r.impact?'Expected impact · '+r.impact:'',r.severity?'Materiality · '+r.severity:''].filter(Boolean).join(' · ')
   card.append(note)
  })
  extra.innerHTML='<details '+(index===3?'open':'')+'><summary>Quarterly comparison</summary>'+sparkCompare(s,old)+'</details>'+
   (index===3?reviews.map(v=>'<article><b>Exceptional review · '+esc(v.time)+'</b><p>'+esc(v.reason)+'</p>'+evidenceText(v.review+' '+v.source)+'</article>').join('')+
   '<details><summary>Neutral Spark Plugs · '+list.length+'</summary>'+list.map(r=>sparkResearch(r,s,old)).join('')+'</details>'+
   history.map(h=>'<details><summary>'+esc(h.period+' · '+h.date)+'</summary>'+h.rows.map(r=>sparkResearch(r,h)).join('')+'</details>').join(''):'')
 }catch{extra.textContent='Quarterly history unavailable. Select the date to retry.'}
}
async function openPartial(row,index){
 const dialog=document.createElement('dialog')
 dialog.style.cssText='width:min(720px,92vw);max-height:85vh;background:var(--card,Canvas);color:inherit;border:1px solid #7087a7;border-radius:16px;padding:22px;line-height:1.55'
 dialog.innerHTML='<form method="dialog"><button style="float:right">Close</button></form><h2>'+esc(row.company)+'</h2><p>Q2 FY 2027 · A1–A3 only · 18 other Spark Plugs not assessed</p><section>Loading…</section>'
 document.body.append(dialog)
 dialog.onclose=()=>dialog.remove()
 dialog.showModal()
 const box=dialog.querySelector('section')
 try{
 const {current:s}=await (await fetch('/spark-history?q='+encodeURIComponent(row.ticker),{cache:'no-store'})).json()
 const draw=i=>{
 const rows=s.rows.filter(r=>['A1','A2','A3'].includes(r.code)&&(i===3||r.status===sparkLabels[i]))
 box.innerHTML=[...sparkLabels,'All three'].map((name,j)=>'<button aria-pressed="'+(j===i)+'">'+name+'</button>').join(' ')+(rows.map(r=>sparkResearch(r,s)).join('')||'<p>No '+esc(sparkLabels[i])+' Spark Plugs currently recorded in A1–A3.</p>')
 box.querySelectorAll('button').forEach((b,j)=>b.onclick=()=>draw(j))
 }
 draw(index)
 }catch{box.textContent='Research unavailable. Please retry.'}
}
