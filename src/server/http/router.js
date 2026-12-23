export default {async fetch(req,env){
const url=new URL(req.url),user=req.headers.get('oai-authenticated-user-id'),q=(url.searchParams.get('q')||'').slice(0,90)
if(url.pathname==='/research-review'&&env.stagingActionAliases&&req.method==='POST')return researchReview(req,env,user)
if(url.pathname==='/tranches'){
 const headers={'Cache-Control':'private, no-store'}
 if(!user||!env.BUCKET)return new Response(null,{status:401})
 const path='tranches/'+encodeURIComponent(user)+'/'
 if(req.method==='GET'){
  const page=await env.BUCKET.list({prefix:path,include:['customMetadata']})
  return Response.json(Object.fromEntries(page.objects.map(o=>[o.key.slice(path.length),o.customMetadata?.count])),{headers})
 }
 if(req.method!=='POST'||req.headers.get('x-tti')!=='tranches'||req.headers.get('origin')!==url.origin)return new Response(null,{status:403})
 const {ticker,count}=await req.json()
 if(!/^[A-Z0-9]{1,30}$/.test(ticker)||typeof count!=='string'||!/^([0-5]|)$/.test(count))return new Response(null,{status:400})
 await env.BUCKET.put(path+ticker,JSON.stringify({count}),{customMetadata:{count}})
 return Response.json({count},{headers})
}
if(url.pathname==='/NSE_Financial_Dashboard.html'){
 const headers={'content-type':'text/html;charset=utf-8','cache-control':'private, no-store','referrer-policy':'no-referrer'}
 if(!user||!env.BUCKET||!await env.BUCKET.get(user+'/NSE.json'))return new Response('Open this link from your signed-in NSE review.',{status:403,headers})
 return new Response(nseHistory,{headers})
}
if(url.pathname==='/mcp'&&req.method==='POST')return mcp(req,env,user)
if(url.pathname==='/buckets')return updatePrefs(req,env,user)
if(url.pathname==='/spark-history'){
 if(!user||!norm(q)||excluded(q))return new Response(null,{status:403})
 try{return Response.json(await sparkHistory(env,user,q),{headers:{'Cache-Control':'private, no-store'}})}
 catch{return new Response(null,{status:503})}
}
if(url.pathname==='/rankings'){
 const headers={'Cache-Control':'private, no-store'}
 try{return Response.json(await saved(env,user,url.searchParams.get('cursor')),{headers})}
 catch{return Response.json({error:'Saved reviews are unavailable. Sign in and retry.'},{headers,status:user?503:401})}
}
if(url.pathname==='/lookup'){
if(user&&env.BUCKET&&norm(q)&&!excluded(q)){let f=await env.BUCKET.get(user+'/'+norm(q)+'.json');if(f){const v=await f.json(),prefs=await readPrefs(env,user)
const old=assignBucket(summary(v,norm(q)),prefs.assignments),row=coreView([old],await readCore(env,user),prefs).find(r=>!r.pending)||old
return Response.json({...exchangeGrouping(v),grouping:{id:row.sector,label:row.bucket,manual:!!row.manual}},{headers:{'Cache-Control':'private, no-store'}})}}
return Response.json({},{headers:{'Cache-Control':'private, no-store'}})}
return new Response(page,{headers:{'content-type':'text/html;charset=utf-8','cache-control':'no-store'}})
}}
