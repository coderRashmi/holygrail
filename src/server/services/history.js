async function sparkHistory(env,user,q){
 const raw=await previous(env,user,q).catch(()=>partialReview(env,user,q)),current=sparkSnapshot(raw)
 const ticker=norm(raw.ticker||raw.research?.ticker||q)
 const prefix=archivePrefix(user,ticker),reviews=[],quarters=new Map()
 let cursor
 do{
  const page=await env.BUCKET.list({prefix,cursor,limit:100})
  const preloaded=env.BUCKET.getMany?await env.BUCKET.getMany(page.objects.map(o=>o.key)):null
  for(const o of page.objects){
   if(!o.key.startsWith(prefix))continue
   const obj=preloaded?preloaded.get(o.key):await env.BUCKET.get(o.key)
   if(!obj)continue
   const v=await obj.json()
   if(v.exceptional){reviews.push(v);continue}
   const snap=sparkSnapshot(v),index=sparkIndex(snap.period)
   if(index===null||index>=sparkIndex(current.period))continue
   const time=+new Date(o.uploaded)||Number(o.key.slice(prefix.length,-5))||0
   if(!quarters.has(index)||quarters.get(index).time<time)quarters.set(index,{time,snap})
  }
  cursor=page.truncated?page.cursor:null
 }while(cursor)
 return {current,history:[...quarters.values()].map(x=>x.snap).sort((a,b)=>sparkIndex(b.period)-sparkIndex(a.period)),reviews}
}
async function saveException(env,user,query,report){
 const raw=await previous(env,user,query),v=JSON.parse(report)
 if(!str(v.reason)||!/^https:\/\//.test(v.source)||!str(v.review))throw Error('Provide reason, source and review')
 const key=archivePrefix(user,raw.ticker||raw.research?.ticker||query)+'event-'+crypto.randomUUID()+'.json'
 const record={exceptional:true,reason:v.reason,source:v.source,review:v.review,time:new Date().toISOString()}
 await env.BUCKET.put(key,JSON.stringify(record))
 return 'Exceptional review recorded '+record.time+'. Official snapshot preserved.'
}
