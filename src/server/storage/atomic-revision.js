async function archiveAndReplace(env,user,ticker,prior,updated){
 const b=env.BUCKET
 const edits=[]
 for(const key of new Set([ticker,norm(prior.company),norm(prior.company).replace(/(LIMITED|LTD)$/,'')])){
  const path=user+'/'+key+'.json',obj=await b.get(path)
  if(!obj)continue
  const raw=await obj.json()
  if(norm(raw.research?.ticker||raw.ticker)!==ticker)continue
  if(JSON.stringify(raw)!==JSON.stringify(prior))throw Error('Different alias '+key)
  edits.push({obj,path})
 }
 if(!edits.length)throw Error('No report')
 const archived=archivePrefix(user,ticker)+Date.now()+'-'+crypto.randomUUID()+'.json'
 await b.put(archived,JSON.stringify(prior))
 if(!await b.get(archived))throw Error('Archive failed')
 const body=JSON.stringify(updated)
 for(const {obj,path} of edits){
  if(!await b.put(path,body,{onlyIf:{etagMatches:obj.etag},customMetadata:obj.customMetadata||{}}))throw Error('Refresh '+ticker)
  if(await(await b.get(path)).text()!==body)throw Error('Readback failed')
 }
 const snap=sparkSnapshot(updated)
 return JSON.stringify({ticker,counts:snap.counts,neutral:snap.rows.filter(r=>r.status==='Neutral').length,aliases:edits.length})
}
