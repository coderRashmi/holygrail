let universeFlat=false
function drawUniverse(rows,by){
 const mixed=new Set(rows.map(r=>displayDate(snapshot(r)?.checked)).filter(Boolean)).size>1
 $('cards').innerHTML=header(rows,by)+sectors.map((sector,id)=>{
  const members=rows.filter(r=>r.sector===id)
  if(!members.length)return ''
  const buckets=new Map()
  for(const row of members){
   const name=row.bucket||'Other'
   if(!buckets.has(name))buckets.set(name,[])
   buckets.get(name).push(row)
  }
  return '<section><h3>'+esc(sector)+' · '+members.length+'</h3>'+[...buckets.keys()].sort((a,b)=>a.localeCompare(b)).map(name=>{
   const group=buckets.get(name),key='universe|'+id+'|'+name
   return '<details class=bucket data-name="'+esc(key)+'" '+(opened.get(key)??true?'open':'')+'><summary>'+esc(name)+'<b>'+group.length+'</b></summary>'+compact(group,by,false,mixed)+'</details>'
  }).join('')+'</section>'
 }).join('')+(loaded&&!rows.length?'<p>No matching companies.</p>':'')
 bindBuckets()
}
function drawBuckets(rows,id,only,by){
 const names=only?[$('pageTitle').textContent]:[...new Set(rows.map(r=>r.bucket))].sort((a,b)=>a.localeCompare(b))
 const requested=String(location.hash||'').split('/')[1]
 $('cards').innerHTML=(rows.length?header(rows,by):"")+names.map(name=>{
  const group=only?rows:rows.filter(r=>r.bucket===name)
  const key=id+'|'+name,focus=requested==='b-'+encodeURIComponent(name)
  const open=opened.get(key)??(!!only||focus)
  return '<details class=bucket data-name="'+esc(key)+'" '+(open?'open':'')+'><summary>'+esc(name)+'<b>'+group.length+'</b></summary>'+compact(group,by,false,new Set(rows.map(r=>displayDate(snapshot(r)?.checked)).filter(Boolean)).size>1)+'</details>'
 }).join('')||(loaded?'<p>No companies in this sector yet.</p>':'')
 bindBuckets(requested)
}
function bindBuckets(requested){
 const panels=$('cards').querySelectorAll?.('details')
 if(requested?.startsWith('b-'))panels?.forEach(el=>{
  if(requested==='b-'+encodeURIComponent(el.dataset.name.slice(2)))el.scrollIntoView({block:'nearest'})
 })
 panels?.forEach(el=>el.ontoggle=()=>{
  if(!el.isConnected)return
  opened.set(el.dataset.name,el.open)
  try{sessionStorage.setItem('tti-open',JSON.stringify([...opened]))}catch{}
 })
}
