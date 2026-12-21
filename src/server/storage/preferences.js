const prefsKey=user=>'bucket-prefs/'+encodeURIComponent(user)+'.json'
async function readPrefs(env,user){
 const item=await env.BUCKET.get(prefsKey(user))
 return item?await item.json():{custom:[],assignments:{}}
}
async function updatePrefs(req,env,user){
 const headers={'Cache-Control':'private, no-store'}
 if(!user||!env.BUCKET)return Response.json({}, {status:401})
 if(req.method==='GET')return Response.json(await readPrefs(env,user),{headers})
 if(req.method!=='POST'||req.headers.get('x-tti')!=='buckets'||(req.headers.get('origin')&&req.headers.get('origin')!==new URL(req.url).origin))return Response.json({}, {status:403})
 const {id,label,keys,action}=await req.json()
 if(!Number.isInteger(id)||!buckets[id]||!Array.isArray(keys)||keys.length>4||!['create','set','reset'].includes(action))return Response.json({},{status:400})
 let name=bucketLabel(label)
 if(action!=='reset'&&(!name||name==='Needs a bucket'||/[<>]/.test(name)))return Response.json({},{status:400})
 const prefs=await readPrefs(env,user)
 const found=[...buckets[id],...prefs.custom.filter(c=>c.id===id).map(c=>c.label)].find(c=>c.toLowerCase()===name.toLowerCase())
 if(!found&&action!=='reset')prefs.custom.push({id,label:name})
 const affected=new Set(keys.map(normalize).filter(Boolean))
 for(const key of [...affected]){
 const item=await env.BUCKET.get(user+'/'+key+'.json')
 if(item){const old=await item.json();for(const alias of [norm(old.lookup),norm(old.company),norm(old.company).replace(/(LIMITED|LTD)$/,''),norm(old.research?.ticker)])if(alias)affected.add(alias)}
 }
 for(const key of affected){
 if(action==='reset')delete prefs.assignments[key]
 else if(action==='set')prefs.assignments[key]={id,label:found||name}
 }
 await env.BUCKET.put(prefsKey(user),JSON.stringify(prefs))
 return Response.json(prefs,{headers})
}
