// Complete only untouched codes. Base reference ratings stay immutable.
async function completePlugs(env,user,query,patch){
 const ticker=norm(query)
 if(!['TVSMOTOR','EICHERMOT','CRAFTSMAN','MCX','NSE','BSE'].includes(ticker))throw Error('Outside completion scope')
 const prior=await previous(env,user,ticker)
 const base=reviewModel(prior)
 if(!base||prior.date!==patch.priorDate||prior.sparkSupplement||base.period&&base.period!=='Q2 FY 2027')throw Error('Check the saved period and date')
 const missing=machineMap.map(x=>x[0]).filter(c=>!base.plugs[c])
 if(!missing.length||missing.length!==Object.keys(patch.plugs).length)throw Error('Check missing codes')
 const ids=new Set([...Object.keys(base.sources),...(pilotKey(prior)?['d','s']:[])])
 for(const [id,src] of Object.entries(patch.sources||{})){
  if(ids.has(id)||!/^[a-z]$/.test(id)||!Array.isArray(src)||!str(src[0])||!/^https:\/\//.test(src[1]))throw Error('Check source '+id)
  ids.add(id)
 }
 for(const code of missing){
  const item=patch.plugs[code]
  if(!Array.isArray(item)||item.length!==3||!plugNames.includes(item[0])||!str(item[1])||!/[0-9]/.test(item[1])||![3,4].includes(item[1].split('|').length)||!item[1].split('|').every(t=>t.trim().length>=8)||!str(item[2])||![...item[2]].every(id=>ids.has(id)))throw Error('Check evidence for '+code)
 }
 const data=structuredClone(prior)
 if(prior.format===standard){
  Object.assign(data.plugs,patch.plugs)
  Object.assign(data.sources,patch.sources||{})
 }else data.sparkSupplement={plugs:patch.plugs,sources:patch.sources||{}}
 data.sparkReviewedAt=new Date().toISOString()
 const keys=new Set([ticker,norm(prior.company),norm(prior.company).replace(/(LIMITED|LTD)$/,'')])
 const updates=[]
 for(const k of keys){
  const o=await env.BUCKET.get(user+'/'+k+'.json')
  if(!o)continue
  const raw=await o.json()
  if(JSON.stringify(raw)===JSON.stringify(prior))updates.push(k)
  else if(norm(raw.research?.ticker||raw.ticker)===ticker)throw Error('Different alias records: '+k)
 }
 if(!updates.includes(ticker))throw Error('Stale record')
 await env.BUCKET.put(archivePrefix(user,ticker)+Date.now()+'-'+crypto.randomUUID()+'.json',JSON.stringify(prior))
 for(const k of updates)await env.BUCKET.put(user+'/'+k+'.json',JSON.stringify(data),{customMetadata:{id:ticker,company:norm(data.company)}})
 const saved=await previous(env,user,ticker)
 if(JSON.stringify(saved)!==JSON.stringify(data))throw Error('Readback mismatch')
 return JSON.stringify({ticker,filled:missing,counts:sparkSnapshot(saved).counts,updated:updates})
}
