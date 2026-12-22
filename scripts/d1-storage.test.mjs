import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {importBatch} from '../src/hosting/migration/import.mjs'
import {createD1ObjectStore} from '../src/server/storage/d1-object-store.mjs'
import {createExternalWorker} from '../src/hosting/cloudflare.mjs'
import app from '../worker/index.js'

// Real SQLite exercises the migration and the SQL operations used by D1.
// This does not contact or write to the user's remote database.
const migration=['0001_object_store.sql','0002_auth_sessions.sql'].map(name=>readFileSync(new URL('../migrations/'+name,import.meta.url),'utf8')).join('\n')
function fixture(){
 const sql=new DatabaseSync(':memory:')
 sql.exec(migration)
 let queries=0
 const db={prepare(text){return {bind(...values){return {
  first:async()=>{queries++;return sql.prepare(text).get(...values)??null},
  all:async()=>{queries++;return {success:true,results:sql.prepare(text).all(...values)}},
  run:async()=>{queries++;const r=sql.prepare(text).run(...values);return {success:true,meta:{changes:r.changes}}}
 }}}}}
 db.batch=async statements=>{sql.exec('BEGIN');try{const results=[];for(const statement of statements)results.push(await statement.run());sql.exec('COMMIT');return results}catch(e){sql.exec('ROLLBACK');throw e}}
 return {db,store:createD1ObjectStore(db),count:()=>queries,close:()=>sql.close()}
}
test('D1 object store preserves JSON, metadata, dates, conditional revisions and list scope',async()=>{
 const f=fixture(),s=f.store
 try{
  const key='owner/EXAMPLE.json'
  assert.equal(await s.get(key),null)
  const first=await s.put(key,'{"company":"Example"}',{customMetadata:{id:'EXAMPLE'},onlyIf:{etagDoesNotMatch:'*'}})
  assert(first.etag)
  assert.equal(await s.put(key,'{}',{onlyIf:{etagDoesNotMatch:'*'}}),null)
  assert.deepEqual((await s.get(key)).customMetadata,{id:'EXAMPLE'})
  assert.deepEqual(await (await s.get(key)).json(),{company:'Example'})
  assert.equal(await s.put(key,'{"company":"stale"}',{onlyIf:{etagMatches:'stale'}}),null)
  const second=await s.put(key,'{"company":"Revised"}',{customMetadata:{id:'EXAMPLE'},onlyIf:{etagMatches:first.etag}})
  assert.notEqual(first.etag,second.etag)
  assert.equal(await s.put(key,'{}',{onlyIf:{etagMatches:first.etag}}),null)
  await s.put('owner/ABC.json','{}')
  await s.put('other/ABC.json','{}')
  await s.put('ownerish/WRONG.json','{}')
  await s.put('owner/%_literal.json','{}')
  const firstPage=await s.list({prefix:'owner/',limit:1})
  assert.equal(firstPage.truncated,true)
  const secondPage=await s.list({prefix:'owner/',cursor:firstPage.cursor,limit:2})
  assert.deepEqual([...firstPage.objects,...secondPage.objects].map(o=>o.key),['owner/%_literal.json','owner/ABC.json',key])
  assert.equal(secondPage.truncated,false)
  assert.deepEqual((await s.list({prefix:'owner/%_'})).objects.map(o=>o.key),['owner/%_literal.json'])
  await assert.rejects(()=>s.list({prefix:'owner/',cursor:'other/ABC.json'}),/cursor/)
  const count=f.count()
  const results=await s.getMany([key,'owner/ABC.json','none',key])
  assert.equal(results.size,2)
  assert.equal(f.count()-count,1)
  await s.delete(key)
  assert.equal(await s.get(key),null)
  await assert.rejects(()=>s.put('owner/bad.json','not json'))
  await assert.rejects(()=>s.put('owner/oversize.json',JSON.stringify('a'.repeat(1_800_001))),/row limit/)
 }finally{f.close()}
})
const origin='https://freedombits-staging.dhanvantari.workers.dev'
const envFor=db=>({DB:db,GITHUB_CLIENT_ID:'test-client',GITHUB_CLIENT_SECRET:'fixture-only-secret',OWNER_GITHUB_ID:'12345',SESSION_SECRET:Buffer.alloc(32,1).toString('base64url'),STAGING_ORIGIN:origin})
function provider(ownerId=12345,{scope='',tokenStatus=200,userStatus=200}={}){
 let consumed=false
 return async(url,init)=>{
  if(url==='https://github.com/login/oauth/access_token'){
   assert.equal(init.method,'POST')
   assert.equal(init.body.get('client_id'),'test-client')
   assert.equal(init.body.get('client_secret'),'fixture-only-secret')
   assert.equal(init.body.get('redirect_uri'),origin+'/auth/callback')
   assert.match(init.body.get('code_verifier'),/^[A-Za-z0-9_-]{43}$/)
   if(consumed)return Response.json({error:'bad_verification_code'})
   consumed=true
   return Response.json({access_token:'fixture-token',scope,token_type:'bearer'},{status:tokenStatus})
  }
  assert.equal(url,'https://api.github.com/user')
  assert.equal(init.headers.Authorization,'Bearer fixture-token')
  return Response.json({id:ownerId},{status:userStatus})
 }
}
const getCookie=(res,name)=>res.headers.getSetCookie().find(c=>c.startsWith(name+'='))?.split(';')[0]
async function begin(worker,env){
 const login=await worker.fetch(new Request(origin+'/auth/login'),env)
 assert.equal(login.status,303)
 const redirect=new URL(login.headers.get('location'))
 assert.equal(redirect.origin,'https://github.com')
 assert.equal(redirect.pathname,'/login/oauth/authorize')
 assert.equal(redirect.searchParams.get('code_challenge_method'),'S256')
 assert.match(redirect.searchParams.get('code_challenge'),/^[A-Za-z0-9_-]{43}$/)
 assert.equal(redirect.searchParams.has('scope'),false)
 const stateCookie=getCookie(login,'__Host-fb-oauth')
 assert.match(login.headers.get('set-cookie'),/Secure; HttpOnly; SameSite=Lax/)
 const callback=origin+'/auth/callback?code=fixture&state='+redirect.searchParams.get('state')
 return {stateCookie,callback,challenge:redirect.searchParams.get('code_challenge')}
}
async function signIn(worker,env){
 const {stateCookie,callback,challenge}=await begin(worker,env)
 const claims=JSON.parse(Buffer.from(stateCookie.split('=')[1].split('.')[0],'base64url').toString())
 assert.equal(createHash('sha256').update(claims.verifier).digest('base64url'),challenge)
 const res=await worker.fetch(new Request(callback,{headers:{cookie:stateCookie}}),env)
 assert.equal(res.status,303)
 assert.equal(res.headers.get('location'),'/')
 const session=getCookie(res,'__Host-fb-session')
 assert(session)
 assert(!session.includes('fixture-token'))
 return session
}
test('OAuth protects data, checks owner, PKCE/state, prevents spoofing, and revokes sessions at logout',async()=>{
 const f=fixture(),env=envFor(f.db)
 const application={fetch:async(req,env)=>Response.json({user:req.headers.get('oai-authenticated-user-id'),hasStore:!!env.BUCKET,cookie:req.headers.get('cookie'),auth:req.headers.get('authorization')})}
 try{
  const worker=createExternalWorker(application,provider())
  const root=await worker.fetch(new Request(origin+'/'),env)
  assert.equal(root.status,200)
  assert.match(await root.text(),/Sign in with GitHub/)
  const request=new Request(origin+'/rankings',{headers:{'oai-authenticated-user-id':'attacker','authorization':'Bearer fake'}})
  assert.equal((await worker.fetch(request,env,{access:{aud:'fake'}})).status,401)
  assert.equal((await worker.fetch(request,{})).status,503)
  assert.equal((await worker.fetch(request,{...env,SESSION_SECRET:'weak'})).status,503)
  assert.equal((await worker.fetch(new Request('https://different.example.test/'),env)).status,403)
  const {stateCookie,callback}=await begin(worker,env)
  assert.equal((await worker.fetch(new Request(callback),env)).status,403)
  assert.equal((await worker.fetch(new Request(callback+'&state=wrong',{headers:{cookie:stateCookie}}),env)).status,403)
  assert.equal((await worker.fetch(new Request(callback,{headers:{cookie:stateCookie+'x'}}),env)).status,403)
  // Wrong account and unexpected scope never receive a session.
  for(const other of [provider(67890),provider(12345,{scope:'repo'}),provider(12345,{tokenStatus:500}),provider(12345,{userStatus:401})]){
   const unauthorizedWorker=createExternalWorker(application,other)
   const flow=await begin(unauthorizedWorker,env)
   const response=await unauthorizedWorker.fetch(new Request(flow.callback,{headers:{cookie:flow.stateCookie}}),env)
   assert.equal(response.status,403)
   assert.equal(getCookie(response,'__Host-fb-session'),undefined)
  }
  const session=await signIn(worker,env)
  const authorized=()=>new Request(origin+'/rankings',{headers:{cookie:session,'oai-authenticated-user-id':'attacker','authorization':'Bearer fake'}})
  const result=await worker.fetch(authorized(),env)
  assert.deepEqual(await result.json(),{user:'owner',hasStore:true,cookie:null,auth:null})
  assert.equal(result.headers.get('cache-control'),'private, no-store')
  assert.equal((await worker.fetch(new Request(origin+'/rankings',{headers:{cookie:session+'x'}}),env)).status,401)
  assert.equal((await worker.fetch(authorized(),{...env,OWNER_GITHUB_ID:'67890'})).status,401)
  const unsafe=new Request(origin+'/mcp',{method:'POST',headers:{origin:'https://other.example',cookie:session},body:'{}'})
  assert.equal((await worker.fetch(unsafe,env)).status,403)
  assert.equal((await worker.fetch(new Request(origin+'/auth/logout',{method:'POST',headers:{origin:'https://other.example',cookie:session}}),env)).status,403)
  const logout=await worker.fetch(new Request(origin+'/auth/logout',{method:'POST',headers:{origin,cookie:session}}),env)
  assert.equal(logout.status,303)
  assert.match(logout.headers.get('set-cookie'),/Max-Age=0/)
  assert.equal((await worker.fetch(authorized(),env)).status,401)
  const expiryWorker=createExternalWorker(application,provider())
  const expiring=await signIn(expiryWorker,env)
  await f.db.prepare('UPDATE auth_sessions SET expires_at = ?').bind(0).run()
  assert.equal((await expiryWorker.fetch(new Request(origin+'/rankings',{headers:{cookie:expiring}}),env)).status,401)
 }finally{f.close()}
})
test('existing company assessment and granular MACHINE update run through D1 without changing other domains',async()=>{
 const f=fixture(),worker=createExternalWorker(app,provider()),env=envFor(f.db)
 try{
  const session=await signIn(worker,env)
  const call=async(name,args)=>(await (await worker.fetch(new Request(origin+'/mcp',{method:'POST',headers:{origin,cookie:session,'content-type':'application/json'},body:JSON.stringify({id:1,method:'tools/call',params:{name,arguments:args}})}),env)).json()).result
  const guide=(await call('assessment_guide',{company:'EXAMPLE'})).content[0].text
  const {vTemplate}=JSON.parse(guide.split('\n').at(-1).split(' After research call')[0])
  const points='Sales grew 30%.|Earnings rose 15%.|Volume rose 5%.'
  const draft={...vTemplate,company:'Example Manufacturing',ticker:'EXAMPLE',date:'2026-12-16',scope:'Consolidated',bucket:'Equipment',sector:'Industrials',quarterCap:'Small',weekly:{stage:'S2',weeks:35,trend:'Uptrend',checked:'2026-12-16'},sources:Object.fromEntries(Object.keys(vTemplate.sources).map(k=>[k,[k,'https://example.org/'+k]])),machine:vTemplate.machine.map(()=>[4,points,'d']),cylinders:vTemplate.cylinders.map(()=>[4,3,points,points,'q']),debtReview:{basis:'gross',start:100,end:80,outlook:3},plugs:Object.fromEntries(Object.keys(vTemplate.plugs).map(k=>[k,['Neutral',points,'c']])),business:vTemplate.business.map((_,i)=>[i===18?2:1,'Evidence from the company'])}
  const save=await call('save_assessment',{company:'EXAMPLE',report:JSON.stringify(draft)})
  assert(!save.isError,save.content[0].text)
  const before=await (await f.store.get('owner/EXAMPLE.json')).json()
  const read=JSON.parse((await call('get_machine_dimension',{company:'EXAMPLE',dimension:'A'})).content[0].text)
  const patch={company:'EXAMPLE',dimension:'A',period:read.period,priorDate:read.priorDate,before:read.before,rating:5,comment:'Market demand strengthened.|Ownership remained stable.|Capital allocation disciplined.',sourceIds:'d'}
  const result=await call('update_machine_dimension',patch)
  assert(!result.isError,result.content[0].text)
  const after=await (await f.store.get('owner/EXAMPLE.json')).json()
  assert.deepEqual(after,{...before,machine:before.machine.map((r,i)=>i===1?[5,patch.comment,'d']:r)})
  assert.deepEqual(await (await f.store.get('owner/EXAMPLEMANUFACTURING.json')).json(),after)
  assert.equal((await f.store.list({prefix:'review-history/owner/EXAMPLE/'})).objects.length,1)
  assert((await call('update_machine_dimension',patch)).isError)
  const rankings=await worker.fetch(new Request(origin+'/rankings',{headers:{cookie:session}}),env)
  assert.equal(rankings.status,200)
  assert.equal((await rankings.json()).rows[0].ticker,'EXAMPLE')
  assert.equal(await f.store.get('attacker/EXAMPLE.json'),null)
  // Representative 53-company universe with ticker and name-alias records.
  // Check one full ranking request stays below the free-plan SQL query limit.
  for(let i=1;i<53;i++){
   const ticker='SYNTH'+i,company='Synthetic Company '+i
   const fixture={...after,ticker,company}
   await f.store.put('owner/'+ticker+'.json',JSON.stringify(fixture),{customMetadata:{id:ticker}})
   await f.store.put('owner/SYNTHETICCOMPANY'+i+'.json',JSON.stringify(fixture),{customMetadata:{id:ticker}})
  }
  const begin=f.count()
  const all=await call('sector_rankings',{})
  assert(!all.isError,all.content[0].text)
  const ranked=JSON.parse(all.content[0].text).groups.flatMap(g=>g.companies)
  assert.equal(ranked.length,53)
  assert.equal(new Set(ranked.map(r=>r.ticker)).size,53)
  assert(f.count()-begin<50, 'D1 query count exceeded free Worker limit: '+(f.count()-begin))
 }finally{f.close()}
})

test('migration preserves exact content and historical upload date, rejects altered or out-of-scope records, and permits safe retries',async()=>{
 const f=fixture(),metadata={id:'EXAMPLE'},uploaded='2026-12-20T00:00:00.000Z'
 const record=(key,body)=>({key,body,metadata,uploaded,sha256:createHash('sha256').update(JSON.stringify([key,body,metadata,uploaded])).digest('hex')})
 try{
  const example=record('owner/EXAMPLE.json','{"score":9}')
  assert.deepEqual(await importBatch(f.db,'check',[example]),{matched:0,missing:1})
  assert.equal(await f.store.get(example.key),null)
  assert.deepEqual(await importBatch(f.db,'write',[example]),{matched:1,missing:0})
  assert.deepEqual(await importBatch(f.db,'write',[example]),{matched:1,missing:0})
  assert.deepEqual(await importBatch(f.db,'verify',[example]),{matched:1,missing:0})
  assert.equal(await (await f.store.get(example.key)).text(),example.body)
  assert.equal((await f.store.get(example.key)).uploaded.toISOString(),uploaded)
  assert.deepEqual((await f.store.get(example.key)).customMetadata,metadata)
  await assert.rejects(()=>importBatch(f.db,'write',[record('owner/EXAMPLE.json','{"score":0}'),record('owner/NEW.json','{}')]),/differs/)
  assert.equal(await f.store.get('owner/NEW.json'),null)
  await assert.rejects(()=>importBatch(f.db,'write',[{...example,body:'{}'}]),/Checksum/)
  await assert.rejects(()=>importBatch(f.db,'write',[record('other/SECRET.json','{}')]),/Invalid record/)
  const history=record('review-history/owner/EXAMPLE/2026-12-20-INITIAL.json','{}')
  const selection=record('research-selection/owner/Q2FY27.json',JSON.stringify({universe:Array.from({length:53},(_,i)=>'T'+i),winners:['T0']}))
  await importBatch(f.db,'write',[history,selection])
  assert.equal((await f.store.get(history.key)).uploaded.toISOString(),uploaded)
  assert.equal((await (await f.store.get(selection.key)).json()).universe.length,53)
  const worker=createExternalWorker(app,provider()),env=envFor(f.db)
  assert.equal((await worker.fetch(new Request(origin+'/migration/import'),env)).status,401)
  const session=await signIn(worker,env)
  assert.equal((await worker.fetch(new Request(origin+'/migration/import',{headers:{cookie:session}}),env)).status,200)
  const checked=await worker.fetch(new Request(origin+'/migration/import/batch',{method:'POST',headers:{cookie:session,origin,'content-type':'application/json'},body:JSON.stringify({mode:'verify',records:[example]})}),env)
  assert.deepEqual(await checked.json(),{matched:1,missing:0})
 }finally{f.close()}
})
