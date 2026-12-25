function coreKey(user){
 if(!user)throw Error('Sign in first')
 return 'dhruva/'+encodeURIComponent(user)+'.json'
}
async function readCore(env,user){
 const object=await env.BUCKET.get(coreKey(user))
 return object?(await object.json()).filter(row=>!excluded(row[0])&&!excluded(row[1])):[]
}
async function coreTask(env,user,write){
 const key=coreKey(user)
 if(write){
 const {operation,rows}=JSON.parse(write)
 if(operation==='append-core'){
 const existing=await readCore(env,user)
 if(!existing.length||!Array.isArray(rows)||!rows.length||rows.length>25)throw Error('Check additions')
 const ids=new Set(existing.map(r=>norm(r[0]))),added=[]
 for(const [t,n,c] of rows){
 if(!/^[A-Z0-9&-]{1,25}$/.test(t)||!norm(t)||typeof n!=='string'||!n||n.length>90||!/^[0-4][0-9a]$/.test(c)||!buckets[+c[0]][parseInt(c[1],16)]||['HEROMOTOCO','ATHERENERG'].includes(norm(t)))throw Error('Check symbol and bucket')
 if(!ids.has(norm(t))){added.push([t,n,c]);ids.add(norm(t))}
 }
 if(added.length)await env.BUCKET.put(key,JSON.stringify([...added,...existing]))
 return JSON.stringify({added:added.map(r=>r[0]),total:ids.size})
 }
 if(operation!=='core-roster'||!Array.isArray(rows)||rows.length!==152||new Set(rows.map(r=>norm(r[0]))).size!==152||rows.some(([t,n,c])=>!norm(t)||!n||!buckets[+c[0]]||['HEROMOTOCO','ATHERENERG'].includes(norm(t))))throw Error('Invalid roster')
 if((await readCore(env,user)).length)throw Error('Already imported')
 await env.BUCKET.put(key,JSON.stringify(rows))
 return 'Imported '+rows.length+' Core companies'
 }
 const core=await readCore(env,user),ids=new Set()
 let cursor
 do{
 const page=await env.BUCKET.list({prefix:user+'/',limit:500,include:['customMetadata'],...(cursor?{cursor}:{})})
 for(const o of page.objects)ids.add(o.customMetadata?.id||o.key.slice(user.length+1,-5))
 cursor=page.truncated?page.cursor:null
 }while(cursor)
 const pending=core.filter(([t])=>!ids.has(norm(t)))
 return JSON.stringify({total:core.length,saved:core.length-pending.length,pending:pending.length,queue:pending.map(([t,n])=>[t,n])})
}
