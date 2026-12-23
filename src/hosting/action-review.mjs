// Only served after staging owner authentication. Use the existing same-origin
// dispatcher and its archived, version-checked single-row write path.
export const actionReview=`<!doctype html><html lang="en"><meta charset="utf-8">
<title>FreedomBits · Action review</title>
<style>body{max-width:920px;margin:3rem auto;font:16px/1.5 system-ui;color:#18334a;padding:1rem}
pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#eef5f7;padding:1rem}
textarea{width:100%;font:inherit}button,select,input{font:inherit;padding:.5rem}button{cursor:pointer}
output{display:block;font-weight:bold;margin:1rem 0}</style>
<a href="/">FreedomBits staging</a><h1>Review MACHINE Action</h1>
<label>Company <select id="ticker"></select></label> <button id="load">Read saved assessment</button>
<output id="status">Checking locked selection…</output><pre id="prior"></pre>
<details><summary>Research evidence and sources</summary><button disabled id="evidence">Load supporting research</button><pre id="facts"></pre></details>
<label>Three comments with scores, separated by |<textarea id="comments" rows="7"></textarea></label>
<label>Action / 5 <input id="rating" type="number" min="0" max="5"></label>
<label>Source IDs <input id="ids" size="12"></label>
<button disabled id="save">Archive and save Action</button>
<h2>Verified changes this session</h2><pre id="audit"></pre>
<h2>Archive comparison</h2>
<button id="compare">Check all 53 archived assessments</button>
<pre id="summary"></pre>
<script>
const el=id=>document.getElementById(id)
const statusLine=el('status'), save=el('save'), load=el('load'), ticker=el('ticker')
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
async function call(name,args){
 const response=await fetch('/mcp',{method:'POST',headers:{'Content-Type':'application/json'},
 body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}})})
 if(!response.ok)throw Error('Session unavailable')
 const {result}=await response.json()
 if(!result||result.isError)throw Error(result?.content?.[0]?.text||'Request failed')
 return JSON.parse(result.content[0].text)
}
const guide=company=>call('assessment_guide',{company})
const selection=()=>guide('Research selections')
const report=key=>guide('Quarterly: '+key)
const dimension=company=>call('get_machine_dimension',{company,dimension:'A'})
let lock,current
function clear(){
 current=null
 el('evidence').disabled=save.disabled=true
 for(const id of ['prior','facts'])el(id).textContent=''
 for(const id of ['comments','ids','rating'])el(id).value=''
 statusLine.textContent='Read the selected company first.'
}
ticker.onchange=clear
el('compare').onclick=async()=>{
 if(!lock)return
 el('compare').disabled=true
 const summary=el('summary')
 summary.textContent='Company · Action /5 · MACHINE /10 · Archive check\\n'
 for(const key of lock.universe){
  try{
   const res=await fetch('/action-audit?company='+encodeURIComponent(key))
   const r=await res.json()
   summary.textContent+=[key,(r.previous??'—')+' → '+r.current,(r.oldTotal??'—')+' → '+r.total,r.verified?'Verified':'Review',r.aliases.length?JSON.stringify(r.aliases):''].join(' · ')+'\\n'
  }catch{summary.textContent+=key+' unavailable\\n'}
 }
 el('compare').disabled=false
}
async function run(fn){
 el('evidence').disabled=load.disabled=ticker.disabled=save.disabled=true
 try{await fn()}catch(error){current=null;statusLine.textContent=error.message+' — re-read before any further action.'}
 finally{load.disabled=ticker.disabled=false;el('evidence').disabled=save.disabled=!current}
}
load.onclick=()=>run(async()=>{
 clear()
 const key=ticker.value
 if(!lock.universe.includes(key))throw Error('Outside selection')
 const row=await dimension(key)
 if(row.dimension!=='A'||row.ticker.toUpperCase().replace(/[^A-Z0-9]/g,'')!==key||!row.weekly)throw Error('Check company identity or row')
 el('prior').textContent=JSON.stringify(row)
 current={key,row}
 statusLine.textContent='Loaded '+key+' · MACHINE '+row.machineScore+'/10'
})
el('evidence').onclick=()=>run(async()=>{
 const {key,row}=current
 const data=await report(key)
 if(!same(row.before,data.machine[1])||data.ticker!==row.ticker||!same(row.weekly,data.weekly))throw Error('Refresh Action')
 el('facts').textContent=JSON.stringify({business:data.business,cylinders:data.cylinders,plugs:data.plugs,note:data.note})
})
save.onclick=()=>run(async()=>{
 const {key,row}=current
 const args={company:row.ticker,beforeWeekly:row.weekly,dimension:'A',period:row.period,priorDate:row.priorDate,before:row.before,
 rating:el('rating').valueAsNumber,comment:el('comments').value.trim(),sourceIds:el('ids').value.trim()}
 if(key!==ticker.value||!same(lock,await selection()))throw Error('Selection changed')
 const result=await call('update_machine_dimension',args)
 const expected=[args.rating,args.comment,args.sourceIds]
 const after=await dimension(key)
 if(after.ticker!==row.ticker||after.dimension!=='A'||after.period!==row.period||!same(after.before,expected)||!same(result.row,expected)||result.machineScore!==after.machineScore)throw Error('Readback mismatch. Stop and reconcile')
 clear()
 el('audit').textContent+=JSON.stringify({ticker:row.ticker,before:row.before,after:after.before,oldTotal:result.previousScore,newTotal:after.machineScore})+'\\n'
 statusLine.textContent='Verified '+key+' · MACHINE '+after.machineScore+'/10 · Action row checked'
})
run(async()=>{
 const saved=await selection()
 if(!Array.isArray(saved?.universe)||saved.universe.length!==53||new Set(saved.universe).size!==53||saved.winners?.length!==14)throw Error('Locked universe unavailable')
 lock=saved
 for(const key of lock.universe)ticker.add(new Option(key,key))
 statusLine.textContent='53 companies · 14 Winners'
})
</script></html>`
