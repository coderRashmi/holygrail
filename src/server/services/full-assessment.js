// Full snapshot creation/replacement. This is not the field-level revision path.
async function saveFullAssessment(env,user,query,report,createOnly=false){
if(!user||!env.BUCKET)throw Error('Authenticated storage unavailable')
const request=JSON.parse(report)
const upgrade=frozen.includes(norm(query))
const v=validateV1(request,query,upgrade)
let original
if(upgrade){
 original=await previous(env,user,norm(query))
 if(norm(original.research?.ticker||original.ticker)!==norm(query))throw Error('Check original')
 if(original.format!==standard){
  const prior=reviewModel(original),key=norm(query)
  if(!prior||v.period!==vTemplate.period||!v.approved||v.sector!=='Consumption'||v.bucket!==buckets[0][0]||
    !machineMap.every(([id])=>(key==='BAJAJAUTO'&&['C2','I3'].includes(id)&&!prior.plugs[id])||v.plugs[id][0]===prior.plugs[id]?.[0])||
    !businessData[key][0].every((choice,i)=>v.business[i][0]===choice)||
    !prior.machine.every(([n],i)=>v.machine[i][0]===n)||
    v.weekly.stage!==weeklySnapshots[key].stage||v.weekly.weeks!==weeklySnapshots[key].weeks)
    throw Error('Migration requires matching reference data')
 }
}
const data=JSON.stringify(v)
if(data.length>160000)throw Error('Report too long')
const aliases=new Set([norm(query),norm(v.company),norm(v.company).replace(/(LIMITED|LTD)$/,'')])
if(upgrade){
 aliases.add(norm(original.company))
 aliases.add(norm(original.company).replace(/(LIMITED|LTD)$/,''))
}
for(const key of aliases){
 const prev=await env.BUCKET.get(user+'/'+key+'.json')
 if(prev&&createOnly)throw Error('Existing company alias')
 if(prev){
  const old=await prev.json()
  if(frozen.includes(norm(old.research?.ticker||old.ticker||''))&&(!upgrade||norm(old.research?.ticker||old.ticker)!==norm(query)))throw Error('Frozen reference')
  if(old.research?.ticker&&norm(old.research.ticker)!==norm(v.ticker))throw Error('Conflicting ticker')
  if(key===norm(query)){
   if(sparkIndex(old.period)>sparkIndex(v.period)||old.date>v.date)throw Error('Cannot replace a newer assessment')
   await env.BUCKET.put(archivePrefix(user,key)+Date.now()+'-'+crypto.randomUUID()+'.json',JSON.stringify(old))
  }
 }
}
for(const key of aliases){
 const options={customMetadata:{id:norm(query),company:norm(v.company)}}
 if(createOnly)options.onlyIf={etagDoesNotMatch:'*'}
 const written=await env.BUCKET.put(user+'/'+key+'.json',data,options)
 if(createOnly&&!written)throw Error('Concurrent creation. Reconcile aliases before retrying.')
}
const savedReport=await (await env.BUCKET.get(user+'/'+norm(query)+'.json')).json()
if(JSON.stringify(savedReport)!==data)throw Error('Readback mismatch')
return JSON.stringify({saved:v.ticker,format:v.format,...statsV1(savedReport),weekly:v.weekly,url:dashboard+'?company='+norm(query)})
}
