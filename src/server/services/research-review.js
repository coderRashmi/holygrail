// This path is enabled only for the authenticated staging browser, never for
// the original Site or the private connector. Preview and commit share validation.
async function researchReview(req,env,user){
 const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
 if(!env.stagingActionAliases||!user||req.method!=='POST'||req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('content-type')!=='application/json')return reply({error:'Owner session required'},403)
 try{
  const {draft,version}=await req.json()
  const key=norm(draft.ticker)
  if(!key||key.length>30||frozen.includes(key)||JSON.stringify(draft).length>160000)throw Error('Invalid draft')
  const lock=await readSelection(env,user)
  if(!lock?.universe?.length)throw Error('Selection unavailable')
  const existing=await env.BUCKET.get(user+'/'+key+'.json')
  const refresh=draft.operation==='editorial-v2'
  let prior,next
  if(refresh){
   if(!existing)throw Error('Missing assessment')
   prior=await existing.json()
   if(prior.format!==standard||norm(prior.ticker)!==key||prior.date!==draft.priorDate||prior.period!==draft.period)throw Error('Refresh the assessment')
   next=structuredClone(prior)
   const prose=value=>{
    if(typeof value!=='string'||!value.trim()||/[<>]/.test(value))throw Error('Plain text required')
    return value
   }
   // Carry every score, source, date and verdict from storage. Only accept text.
   next.metrics=prose(draft.metrics)
   next.note=prose(draft.note)
   for(const [code,comment] of Object.entries(draft.machine||{})){
    const row=prior.machine[machineDimensions.indexOf(code)]
    if(!row)throw Error('Unknown dimension')
    next=machineRevision(next,{dimension:code,period:prior.period,priorDate:prior.date,before:row,rating:row[0],comment:prose(comment),sourceIds:row[2]})
   }
   for(const [i,pair] of Object.entries(draft.cylinders||{})){
    if(!/^[0-3]$/.test(i))throw Error('Unknown cylinder')
    next.cylinders[i][2]=prose(pair[0])
    next.cylinders[i][3]=prose(pair[1])
   }
   for(const [code,text] of Object.entries(draft.plugs||{})){
    if(!Object.hasOwn(prior.plugs,code))throw Error('Unknown Spark Plug')
    next.plugs[code][1]=prose(text)
   }
   for(const [i,text] of Object.entries(draft.business||{})){
    if(!/^(?:[0-9]|1[0-9]|2[0-2])$/.test(i))throw Error('Unknown rubric row')
    next.business[i][1]=prose(text)
   }
   const submitted=Object.fromEntries(Object.keys(next).filter(k=>k==='approved'||Object.hasOwn(vTemplate,k)).map(k=>[k,next[k]]))
   validateV1(submitted,key,false)
   if(JSON.stringify(statsV1(prior))!==JSON.stringify(statsV1(next)))throw Error('Score mismatch')
  }else{
   if(existing||lock.universe.includes(key))throw Error('Existing identity. Use a scoped revision.')
   next=validateV1(draft,key,false)
   if(next.weekly.stage!=='S2'||next.weekly.trend!=='Uptrend')throw Error('New entry requires Stage 2 and an uptrend')
  }
  if(!thesisParts(next.metrics))throw Error('Seven V2 summary sections required')
  const stamp=existing?.etag||'new'
  const summary={ticker:key,company:next.company,mode:refresh?'Editorial refresh':'New company',period:next.period,version:stamp,metrics:next.metrics,...statsV1(next)}
  if(version===undefined)return reply(summary)
  if(version!==stamp)throw Error('Stale preview')
  if(refresh){
   if(JSON.stringify(next)===JSON.stringify(prior))throw Error('Already current')
   await archiveAndReplace(env,user,key,prior,next)
  }else await saveFullAssessment(env,user,key,JSON.stringify(draft),true)
  const actual=await previous(env,user,key)
  if(JSON.stringify(actual)!==JSON.stringify(next)||JSON.stringify(lock)!==JSON.stringify(await readSelection(env,user)))throw Error('Reconcile report and selection before retrying')
  return reply({...summary,verified:true})
 }catch(error){return reply({error:error.message},400)}
}
