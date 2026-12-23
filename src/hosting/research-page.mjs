export const researchPage=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>FreedomBits · Research review</title>
<style>body{margin:5vh auto;max-width:760px;padding:1.4rem;font:17px/1.55 system-ui;color:#193346}
button,input{font:inherit;padding:.6rem;max-width:100%;box-sizing:border-box}button{border:0;border-radius:6px;background:#076661;color:white;cursor:pointer}
button:disabled{opacity:.45}output{display:block;margin:1rem 0;font-weight:bold}article{padding:1rem;background:#f0f6fa;overflow-wrap:anywhere}
a{color:#076661}summary{cursor:pointer}</style>
<a href="/">FreedomBits staging</a><h1>Research review</h1>
<p>Preview a checked V2 file. A new company needs an unused ticker. An editorial refresh keeps the existing ratings, technical reading and portfolio selections.</p>
<label>Research file <input type="file" accept=".json" id="file"></label>
<button id="preview" disabled>Preview</button>
<output id="status" aria-live="polite"></output><article hidden id="review"></article>
<p><button disabled id="save">Save verified draft</button> <a id="link" hidden>Open company</a></p>
<script>
const el=id=>document.getElementById(id)
const file=el('file'),preview=el('preview'),save=el('save'),message=el('status'),review=el('review'),link=el('link')
let draft,version
file.onchange=()=>{
 version=undefined
 preview.disabled=!file.files.length
 save.disabled=review.hidden=link.hidden=true
 message.textContent=''
}
async function run(commit){
 file.disabled=preview.disabled=save.disabled=true
 link.hidden=review.hidden=true
 try{
  if(!commit){
   if(file.files[0].size>400000)throw Error('File too large')
   draft=JSON.parse((await file.files[0].text()).replace(/^\uFEFF/,''))
   version=undefined
  }
  const response=await fetch('/research-review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({draft,version})})
  if(response.status===401)throw Error('Sign in again')
  const data=await response.json()
  if(!response.ok)throw Error(data.error)
  review.replaceChildren()
  const add=(tag,text)=>{const node=document.createElement(tag);node.textContent=text;review.append(node)}
  add('h2',data.company+' · '+data.ticker)
  add('p',data.period+' · MACHINE '+data.machine+'/10 · Four Cylinders '+data.four+'/10 · Business Rank '+data.total+'/610')
  add('p',['Live','Adverse','Watch','Neutral'].map((label,i)=>label+' '+data.counts[i]).join(' · '))
  for(const text of data.metrics.split('·'))add('p',text.trim())
  review.hidden=false
  if(commit&&data.verified){
   message.textContent='Verified saved report and unchanged selection · '+data.ticker
   link.href='/?company='+encodeURIComponent(data.ticker)
   link.hidden=false
  }else if(!commit){
   message.textContent=data.mode+' · Preview only'
   version=data.version
   save.disabled=false
  }
 }catch(error){message.textContent=error.message+' — check the stored record before retrying.'}
 finally{file.disabled=preview.disabled=false}
}
preview.onclick=()=>run(false)
save.onclick=()=>run(true)
</script></html>`
