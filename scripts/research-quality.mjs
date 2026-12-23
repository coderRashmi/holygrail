// Read-only preflight. Compile the same trusted fragments as the Worker.
// Draft text is always data and never part of the compiled source.
import {logicCode,sharedCode} from '../src/build/fragments.mjs'
export const rules=new Function(logicCode+'\n'+sharedCode+
 ';return {validateV1,statsV1,vTemplate,thesisLabels,thesisParts,machineDimensions,validateAction,machineMap,plugNames,businessRubric,normalize,frozen,companySummary}')()

export function preflight(v,only){
 const errors=[],warnings=[],seen=new Map()
 const result={errors,warnings}
 const fail=(path,msg)=>errors.push(path+' — '+msg)
 const warn=(path,msg)=>warnings.push(path+' — '+msg)
 if(!v||typeof v!=='object'||Array.isArray(v)){fail('draft','Expected a JSON object');return result}
 if(!/^\d{4}-\d\d-\d\d$/.test(v.date)||!Number.isFinite(Date.parse(v.date))||new Date(v.date).toISOString().slice(0,10)!==v.date)fail('date','Use a valid ISO assessment date')
 function prose(path,text){
  if(typeof text!=='string'||!text.trim()){fail(path,'Missing text');return}
  const s=text.trim().replace(/ \([0-5]\/5\)$/,'')
  if(!/[.!?]$/.test(s)||s.split(/\s+/).length<4)fail(path,'Write a complete sentence with terminal punctuation')
  if(/<[^>]*>|&(?:amp|lt|gt|quot|nbsp|#\d+);|\uFFFD|(?:\.\.\.|…)$/.test(s))fail(path,'Check HTML, encoding or truncated text')
  if(/₹\s*(?![\s\d])|%%|\d\s+%|\d\.\d+\.\d|(?:NaN|Infinity|undefined)\b/.test(s))fail(path,'Check currency, percentage or number format')
  if(/\b(?:will|expects?|guidance|target|forecast|plans?|proposed|projected)\b/i.test(s))warn(path,'Verify the attribution and distinguish plans from realised results')
  if(/\b(?:announced|planned|pilot|qualification)\b.*\b(?:booked|recognised|realised) revenue\b/i.test(s))warn(path,'Require separate evidence of revenue recognition')
  if(s.split(/\s+/).length>55)warn(path,'Shorten the observation or put supporting detail in the source note')
  if(seen.has(s))warn(path,'Repeated text from '+seen.get(s))
  else seen.set(s,path)
 }
 function source(id){
  const pair=v.sources?.[id]
  if(!/^[a-z]$/.test(id))fail('sources','Use one lowercase letter per source')
  try{
   if(!Array.isArray(pair)||pair.length!==2||typeof pair[0]!=='string'||!pair[0].trim()||typeof pair[1]!=='string'||!/^https:\/\/\S+$/.test(pair[1]))throw Error()
   const url=new URL(pair[1])
   if(!url.hostname||url.username||url.password)throw Error()
  }catch{fail('sources.'+id,'Use a labelled HTTPS reference without credentials')}
 }
 function evidence(path,text,ids){
  if(typeof ids!=='string'||!/^[a-z]+$/.test(ids))fail(path,'Missing source IDs')
  else for(const id of new Set(ids))source(id)
  const points=typeof text==='string'?text.split('|'):[]
  if(![3,4].includes(points.length))fail(path,'Expected three or four evidence points')
  points.forEach((p,i)=>prose(path+'['+i+']',p))
 }
 const checkRating=(path,n)=>{if(!Number.isInteger(n)||n<0||n>5)fail(path,'Expected a rating from 0 to 5')}
 const checks=new Map()
 checks.set('summary',()=>{
  const parts=rules.thesisParts(v.metrics)
  if(!parts)fail('metrics','Expected the seven labelled V2 paragraphs in order')
  else{
   parts.forEach((p,i)=>prose('summary.'+rules.thesisLabels[i],p))
   if(v.metrics.split(/\s+/).length>200)warn('summary','Review length against the ten-minute target')
  }
  if(typeof v.note!=='string'||!v.note.trim())fail('note','Map summary claims to evidence and disclose gaps')
  const citations=String(v.note||'').matchAll(/\[([a-z]+)\]/g)
  const ids=new Set(Array.from(citations,m=>m[1]).join(''))
  if(!ids.size)fail('note','Cite summary evidence using source IDs in square brackets')
  for(const id of ids)source(id)
  for(const id of Object.keys(v.sources||{}))source(id)
 })
 rules.machineDimensions.forEach((code,i)=>{
  const path='machine.'+code
  checks.set(path,()=>{
   const row=v.machine?.[i]
   checkRating(path,row?.[0])
   evidence(path,row?.[1],row?.[2])
   if(code==='A')rules.validateAction(row[0],row[1],v.weekly?.stage)
  })
 })
 for(let i=0;i<4;i++){
  const path='cylinders.'+i
  checks.set(path,()=>{
   const row=v.cylinders?.[i]
   for(const [j,label] of ['existing','prospective'].entries()){
    checkRating(path+'.'+label,row?.[j])
    evidence(path+'.'+label,row?.[j+2],row?.[4])
   }
   if(row?.[2]===row?.[3])fail(path,'Separate demonstrated and prospective evidence')
  })
 }
 for(const [code] of rules.machineMap){
  const path='plugs.'+code
  checks.set(path,()=>{
   const row=v.plugs?.[code]
   const status=row?.[0],text=row?.[1]
   if(!Array.isArray(row))fail(path,'Expected an individual Spark Plug row')
   if(!rules.plugNames.includes(status))fail(path,'Use one approved status')
   evidence(path,text,row?.[2])
   if(!/\d/.test(text))fail(path,'Include a meaningful date or figure')
   const cues={Live:/confirm|monitor|invalidate|watch|next|if\b/i,Watch:/live|qualif|requires?|when|if\b/i,Adverse:/recover|normalis|restore|reverse/i,Neutral:/insufficient|unknown|undisclosed|no evidence|not |lack|unverified/i}
   if(rules.plugNames.includes(status)&&!cues[status].test(text))warn(path,'Review the '+status+' decision test and next milestone')
  })
 }
 rules.businessRubric.forEach((item,i)=>{
  const path='business.'+i
  checks.set(path,()=>{
   const row=v.business?.[i]
   if(!Number.isInteger(row?.[0])||!item[2][row[0]-1])fail(path,'Unknown rubric choice')
   prose(path,row?.[1])
  })
 })
 if(only!==undefined&&!checks.has(only)){fail('scope','Unknown section '+only);return result}
 for(const [path,check] of checks){
  if(only!==undefined&&only!==path)continue
  try{check()}catch(e){fail(path,e.message)}
 }
 if(only===undefined){
  try{
   const model=rules.validateV1(structuredClone(v),v.ticker,rules.frozen.includes(rules.normalize(v.ticker)))
   const stats=rules.statsV1(model)
   if(![stats.machine,stats.four,stats.total].every(Number.isFinite)||stats.counts.reduce((a,b)=>a+b,0)!==21)fail('totals','Check computed scores and status counts')
   else result.totals={machine:stats.machine,four:stats.four,business:stats.total,statuses:Object.fromEntries(rules.plugNames.map((name,i)=>[name,stats.counts[i]]))}
  }catch(e){fail('TTI-V1',e.message)}
 }
 return result
}
