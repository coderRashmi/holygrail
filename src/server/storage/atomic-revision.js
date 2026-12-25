async function archiveAndReplace(env,user,ticker,prior,updated,keepAliasPlugs=false){
 const b=env.BUCKET
 const edits=[]
 for(const key of new Set([ticker,norm(prior.company),norm(prior.company).replace(/(LIMITED|LTD)$/,'')])){
  const path=user+'/'+key+'.json',obj=await b.get(path)
  if(!obj)continue
  const raw=await obj.json()
  if(norm(raw.research?.ticker||raw.ticker)!==ticker)continue
  if(JSON.stringify(raw)!==JSON.stringify(prior)){
   // Allow a separate Spark review only when all other fields match exactly.
   if(!keepAliasPlugs||key===ticker||!raw.plugs||JSON.stringify({...raw,plugs:prior.plugs})!==JSON.stringify(prior))throw Error('Different alias '+key)
   edits.push({obj,path,key,raw,body:JSON.stringify({...updated,plugs:raw.plugs})})
  }else edits.push({obj,path,body:JSON.stringify(updated)})
 }
 if(!edits.length)throw Error('No report')
 const revision=Date.now()+'-'+crypto.randomUUID()+'.json'
 for(const {key,raw} of [{key:ticker,raw:prior},...edits.filter(edit=>edit.raw)]){
  const archived=archivePrefix(user,key)+revision
  await b.put(archived,JSON.stringify(raw))
  if(await (await b.get(archived))?.text()!==JSON.stringify(raw))throw Error('Archive failed')
 }
 for(const {obj,path,body} of edits){
  if(!await b.put(path,body,{onlyIf:{etagMatches:obj.etag},customMetadata:obj.customMetadata||{}}))throw Error('Refresh '+ticker)
  if(await(await b.get(path)).text()!==body)throw Error('Readback failed')
 }
 const snap=sparkSnapshot(updated)
 return JSON.stringify({ticker,counts:snap.counts,neutral:snap.rows.filter(r=>r.status==='Neutral').length,aliases:edits.length})
}
