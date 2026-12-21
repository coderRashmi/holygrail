const archivePrefix=(user,ticker)=>'review-history/'+encodeURIComponent(user)+'/'+norm(ticker)+'/'
async function allSaved(env,user){
 const all=await saved(env,user)
 while(all.cursor){let next=await saved(env,user,all.cursor);all.rows.push(...next.rows);all.cursor=next.cursor;all.skipped+=next.skipped}
 return dedupe(all.rows)
}
async function previous(env,user,key){
 if(!user||!env.BUCKET||!norm(key))throw Error('Signed-in research connection required')
 const obj=await env.BUCKET.get(user+'/'+norm(key)+'.json')
 if(!obj)throw Error('No assessment for '+key)
 return obj.json()
}
async function archive(env,user,raw){
 const key=archivePrefix(user,raw.research?.ticker||raw.company)+raw.date+'-'+norm(raw.quarter?.period||'initial')+'.json'
 if(!await env.BUCKET.get(key))await env.BUCKET.put(key,JSON.stringify(raw))
 const check=await env.BUCKET.get(key)
 if(!check||(await check.json()).company!==raw.company)throw Error('Could not verify the archive')
 return key
}
