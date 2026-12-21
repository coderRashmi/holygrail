// Keep originals in the quarter archive. Only change the status field.
async function freezeStatuses(env,user,request){
 const tickers=request.tickers
 if(!user||!Array.isArray(tickers)||!tickers.length||tickers.length>8)throw Error('Provide up to eight tickers')
 const results=[]
 for(const ticker of tickers){
  const prior=await previous(env,user,ticker),view=reviewModel(prior)||{plugs:prior.actionReview?.plugs||{},sources:prior.actionReview?.sources||{}}
  if(!view||norm(prior.ticker||prior.research?.ticker)!==norm(ticker)||sparkSnapshot(prior).period!==request.period||machineMap.some(([c])=>!view.plugs[c]))throw Error('Check period or coverage for '+ticker)
  const keys=new Set([norm(ticker),norm(prior.company),norm(prior.company).replace(/(LIMITED|LTD)$/,'')])
  const edits=[]
  for(const key of keys){
   const path=user+'/'+key+'.json',obj=await env.BUCKET.get(path)
   if(!obj)continue
   const raw=await obj.json()
   if(norm(raw.ticker||raw.research?.ticker)!==norm(ticker)||raw.date!==prior.date||sparkSnapshot(raw).period!==request.period)continue
   const updated=structuredClone(raw),plugs=updated.sparkSupplement?.plugs||updated.plugs
   if(!plugs)continue
   const changes=[]
   for(const [code,item] of Object.entries(plugs)){
    if(!item||!['Upcoming','Inactive','Expired','Unverified'].includes(item[0]))continue
    changes.push(code)
    item[0]=verdict(item[0])
   }
   if(!changes.length)continue
   const archiveKey=archivePrefix(user,ticker)+Date.now()+'-'+crypto.randomUUID()+'.json'
   await env.BUCKET.put(archiveKey,JSON.stringify(raw))
   if(!await env.BUCKET.get(archiveKey))throw Error('Archive failed')
   await env.BUCKET.put(path,JSON.stringify(updated),{customMetadata:obj.customMetadata||{},onlyIf:{etagMatches:obj.etag}})
   if(JSON.stringify(await (await env.BUCKET.get(path)).json())!==JSON.stringify(updated))throw Error('Record changed during update: '+key)
   edits.push([key,changes.length])
  }
  results.push([ticker,edits])
 }
 return JSON.stringify(results)
}
