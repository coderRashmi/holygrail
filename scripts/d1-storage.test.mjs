import {exampleAction} from './action-fixture.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createD1ObjectStore} from '../src/server/storage/d1-object-store.mjs'
import {createExternalWorker} from '../src/hosting/cloudflare.mjs'
import app from '../worker/index.js'

// Real SQLite exercises the migration and the SQL operations used by D1.
// This does not contact or write to the user's remote database.
const migration=['0001_object_store.sql','0002_auth_sessions.sql','0004_financial_strength.sql'].map(name=>readFileSync(new URL('../migrations/'+name,import.meta.url),'utf8')).join('\n')
function fixture(){
 const sql=new DatabaseSync(':memory:')
 sql.exec(migration)
 let queries=0
 const db={prepare(text){return {bind(...values){return {
  first:async()=>{queries++;return sql.prepare(text).get(...values)??null},
  all:async()=>{queries++;return {success:true,results:sql.prepare(text).all(...values)}},
  run:async()=>{queries++;const r=sql.prepare(text).run(...values);return {success:true,meta:{changes:r.changes}}}
 }}}}}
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
const connectorKey=Buffer.alloc(32,2).toString('base64url')
const connectorRequest=(method,params={},headers={})=>new Request(origin+'/connector/mcp',{method:'POST',headers:{authorization:'Bearer '+connectorKey,'content-type':'application/json',...headers},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})
test('connector credential is strictly scoped, fails closed, and cannot reach browser routes',async()=>{
 const f=fixture(),env={...envFor(f.db),MCP_API_KEY:connectorKey},worker=createExternalWorker(app,provider())
 try{
  const request=()=>connectorRequest('initialize',{protocolVersion:'2025-11-25'})
  assert.equal((await worker.fetch(request(),envFor(f.db))).status,503)
  assert.equal((await worker.fetch(request(),{...env,MCP_API_KEY:env.SESSION_SECRET})).status,503)
  assert.equal((await worker.fetch(connectorRequest('tools/list',{},{authorization:'Bearer '+env.SESSION_SECRET}),env)).status,401)
  assert.equal((await worker.fetch(connectorRequest('tools/list',{},{authorization:'','oai-authenticated-user-id':'owner'}),env)).status,401)
  assert.equal((await worker.fetch(connectorRequest('tools/list',{},{origin:'https://other.example'}),env)).status,403)
  assert.equal((await worker.fetch(new Request(origin+'/rankings',{headers:{authorization:'Bearer '+connectorKey}}),env)).status,401)
  assert.equal((await worker.fetch(new Request(origin+'/connector/mcp',{headers:{authorization:'Bearer '+connectorKey}}),env)).status,405)
  const init=await worker.fetch(request(),env),value=await init.json()
  assert.equal(init.headers.get('cache-control'),'private, no-store')
  assert.equal(value.result.serverInfo.name,'freedombits-staging')
  assert.equal(value.result.protocolVersion,'2025-11-25')
  assert(!JSON.stringify(value).includes(connectorKey))
  const notice=await worker.fetch(new Request(origin+'/connector/mcp',{method:'POST',headers:{authorization:'Bearer '+connectorKey,'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})}),env)
  assert.equal(notice.status,202)
  const oversized=await worker.fetch(new Request(origin+'/connector/mcp',{method:'POST',headers:{authorization:'Bearer '+connectorKey,'content-type':'application/json'},body:'x'.repeat(33*1024)}),env)
  assert.equal(oversized.status,413)
  assert.equal(f.count(),0,'Authentication and protocol setup must not query or modify D1')
 }finally{f.close()}
})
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
 // scope must be explicitly empty — GitHub silently carries prior-granted scopes when scope is omitted,
 // which would trigger the non-empty-scope denial on callback. scope='' forces a downscope.
 assert.equal(redirect.searchParams.get('scope'),'')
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
  const reviewUrl=env.STAGING_ORIGIN+'/action-review'
  assert.notEqual((await worker.fetch(new Request(reviewUrl),env)).status,200)
  const review=await worker.fetch(new Request(reviewUrl,{headers:{cookie:session}}),env)
  assert.equal(review.status,200)
  const html=await review.text()
  assert.match(html,/update_machine_dimension/)
  new Function(html.split('<script>')[1].split('</script>')[0])
  const guide=(await call('assessment_guide',{company:'EXAMPLE'})).content[0].text
  const {vTemplate}=JSON.parse(guide.split('\n').at(-1).split(' After research call')[0])
  const points='Sales grew 30%.|Earnings rose 15%.|Volume rose 5%.'
  const draft={...vTemplate,company:'Example Manufacturing',ticker:'EXAMPLE',date:'2026-12-16',scope:'Consolidated',bucket:'Equipment',sector:'Industrials',quarterCap:'Small',weekly:{stage:'S2',weeks:35,trend:'Uptrend',checked:'2026-12-16'},sources:Object.fromEntries(Object.keys(vTemplate.sources).map(k=>[k,[k,'https://example.org/'+k]])),machine:vTemplate.machine.map((_,i)=>[4,i===1?exampleAction(4):points,'d']),cylinders:vTemplate.cylinders.map(()=>[4,3,points,points,'q']),debtReview:{basis:'gross',start:100,end:80,outlook:3},plugs:Object.fromEntries(Object.keys(vTemplate.plugs).map(k=>[k,['Neutral',points,'c']])),business:vTemplate.business.map((_,i)=>[i===18?2:1,'Evidence from the company'])}
  const save=await call('save_assessment',{company:'EXAMPLE',report:JSON.stringify(draft)})
  assert(!save.isError,save.content[0].text)
  const reviewPath=origin+'/research-review'
  const page=await worker.fetch(new Request(reviewPath,{headers:{cookie:session}}),env)
  new Function((await page.text()).split('<script>')[1].split('</script>')[0])
  const post=async(draft,version,cookie=session)=>{
   const request=new Request(reviewPath,{method:'POST',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify({draft,version})})
   return worker.fetch(request,env)
  }
  const testLock={universe:['EXAMPLE'],winners:['EXAMPLE']}
  await f.store.put('research-selection/owner/Q2FY27.json',JSON.stringify(testLock))
  const metrics=['Business','Segments','Drivers','Pipeline','Results','Risks','Milestones'].map(x=>x+' — Example makes filtration products.').join(' · ')
  const candidate={...draft,ticker:'FILTER',company:'Filter Example',metrics}
  assert.notEqual((await post(candidate,undefined,'')).status,200)
  assert.equal((await post({...candidate,company:draft.company},'new')).status,400)
  assert.equal((await post({...candidate,weekly:{...candidate.weekly,stage:'S1'}},'new')).status,400)
  const preview=await (await post(candidate)).json()
  assert.equal(preview.version,'new',preview.error)
  assert.equal(await f.store.get('owner/FILTER.json'),null)
  assert.equal((await (await post(candidate,'new')).json()).verified,true)
  assert.equal((await post(candidate,'new')).status,400)
  const original=await (await f.store.get('owner/FILTER.json')).json()
  const copy={ticker:'FILTER',operation:'editorial-v2',metrics,priorDate:draft.date,period:draft.period,note:'Updated explanation.',machine:{M:'Orders grew 20%.|Cash conversion increased by 5%.|Check receipts next quarter.'},business:{0:'Example manufactures filtration systems.'},rating:0}
  const v=await (await post(copy)).json()
  assert.equal(v.mode,'Editorial refresh',v.error)
  assert.equal((await post(copy,'stale')).status,400)
  assert.equal((await (await post(copy,v.version)).json()).verified,true)
  assert.equal((await post(copy,v.version)).status,400)
  const expected=structuredClone(original)
  expected.machine[0][1]=copy.machine.M
  expected.business[0][1]=copy.business[0]
  expected.note=copy.note
  assert.deepEqual(await (await f.store.get('owner/FILTER.json')).json(),expected)
  assert.deepEqual(await (await f.store.get('owner/FILTEREXAMPLE.json')).json(),expected)
  assert.deepEqual(await (await f.store.get('research-selection/owner/Q2FY27.json')).json(),testLock)
  assert.equal((await f.store.list({prefix:'review-history/owner/FILTER/'})).objects.length,1)
  await f.store.delete('research-selection/owner/Q2FY27.json')
  const before=await (await f.store.get('owner/EXAMPLE.json')).json()
  const read=JSON.parse((await call('get_machine_dimension',{company:'EXAMPLE',dimension:'A'})).content[0].text)
  const patch={company:'EXAMPLE',dimension:'A',period:read.period,priorDate:read.priorDate,before:read.before,rating:5,comment:exampleAction(5),sourceIds:'d'}
  const result=await call('update_machine_dimension',patch)
  assert(!result.isError,result.content[0].text)
  const after=await (await f.store.get('owner/EXAMPLE.json')).json()
  assert.deepEqual(after,{...before,machine:before.machine.map((r,i)=>i===1?[5,patch.comment,'d']:r)})
  assert.deepEqual(await (await f.store.get('owner/EXAMPLEMANUFACTURING.json')).json(),after)
  assert.equal((await f.store.list({prefix:'review-history/owner/EXAMPLE/'})).objects.length,1)
  assert((await call('update_machine_dimension',patch)).isError)
  const published={month:'dec2026',model:'pulse-2',signals:{
    EXAMPLE:{status:'Hold',letter:'X',green:true},
    ESTIMATE:{status:'Exit'},BAD:{status:'Other',letter:'B',green:false}
  }}
  await f.store.put('pulse/owner/dec2026.json',JSON.stringify(published))
  await f.store.put('pulse/other/jan2027.json',JSON.stringify({...published,month:'jan2027'}))
  const landing=await worker.fetch(new Request(origin+'/',{headers:{cookie:session}}),env)
  assert.equal(landing.status,200)
  const assignment=(await landing.text()).match(/Object.assign\(monthlySignals,(.*?)\)<\/script>/)
  assert.deepEqual(JSON.parse(assignment[1]),{dec2026:{EXAMPLE:{status:'Hold'}}})
  const rankings=await worker.fetch(new Request(origin+'/rankings',{headers:{cookie:session}}),env)
  assert.equal(rankings.status,200)
  assert.equal((await rankings.json()).rows[0].ticker,'EXAMPLE')
  assert.equal(await f.store.get('attacker/EXAMPLE.json'),null)
  // 53 locked companies plus one independent onboarding with name aliases.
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
  assert.equal(ranked.length,54)
  assert.equal(new Set(ranked.map(r=>r.ticker)).size,54)
  assert(f.count()-begin<50, 'D1 query count exceeded free Worker limit: '+(f.count()-begin))
  // The real external MCP adapter uses the same D1 records, but cannot call
  // full-save, tranches, selection updates or any other unrestricted tools.
  const connectorEnv={...env,MCP_API_KEY:connectorKey}
  const universe=['EXAMPLE',...Array.from({length:52},(_,i)=>'SYNTH'+(i+1))]
  const lock={universe,super20:universe.slice(0,20),ranked:universe.slice(0,46),winners:universe.slice(0,14)}
  await f.store.put('research-selection/owner/Q2FY27.json',JSON.stringify(lock))
  const rpc=async(method,params={},target=connectorEnv)=>{
   const res=await worker.fetch(connectorRequest(method,params),target)
   assert.equal(res.status,200);return (await res.json()).result
  }
  const mcpCall=(name,args={},target=connectorEnv)=>rpc('tools/call',{name,arguments:args},target)
  const listed=(await rpc('tools/list')).tools
  assert.deepEqual(listed.map(v=>v.name).sort(),['get_company_assessment','get_machine_dimension','read_research_universe','sector_rankings','update_machine_dimension'])
  assert.equal(listed.find(v=>v.name==='update_machine_dimension').annotations.readOnlyHint,false)
  assert.deepEqual(JSON.parse((await mcpCall('read_research_universe')).content[0].text),lock)
  const company=JSON.parse((await mcpCall('get_company_assessment',{company:'EXAMPLE'})).content[0].text)
  assert.equal(company.ticker,'EXAMPLE')
  assert((await mcpCall('save_assessment',{company:'EXAMPLE',report:'{}'})).isError)
  assert((await mcpCall('assessment_guide',{company:'Research selections'})).isError)
  const observed=JSON.parse((await mcpCall('get_machine_dimension',{company:'EXAMPLE',dimension:'A'})).content[0].text)
  assert.deepEqual(observed.before,after.machine[1])
  const changed={...patch,period:observed.period,priorDate:observed.priorDate,before:observed.before,rating:3,comment:exampleAction(3)}
  assert((await mcpCall('update_machine_dimension',changed)).isError)
  assert.deepEqual(await (await f.store.get('owner/EXAMPLE.json')).json(),after)
  const enabled={...connectorEnv,MCP_MACHINE_WRITES:'enabled'}
  assert((await mcpCall('update_machine_dimension',{...changed,company:'NOTLOCKED'},enabled)).isError)
  const saved=await mcpCall('update_machine_dimension',changed,enabled)
  assert(!saved.isError,saved.content[0].text)
  const auditUrl=origin+'/action-audit?company=EXAMPLE'
  const audit=async()=>worker.fetch(new Request(auditUrl,{headers:{cookie:session}}),env)
  assert.notEqual((await worker.fetch(new Request(auditUrl),env)).status,200)
  const comparison=await (await audit()).json()
  assert.equal(comparison.previous,5)
  assert.equal(comparison.current,3)
  assert.equal(comparison.verified,true)
  const patched={...after,machine:after.machine.map((row,i)=>i===1?[3,changed.comment,'d']:row)}
  assert.deepEqual(await (await f.store.get('owner/EXAMPLE.json')).json(),patched)
  assert.deepEqual(await (await f.store.get('owner/EXAMPLEMANUFACTURING.json')).json(),patched)
  assert.deepEqual(await (await f.store.get('research-selection/owner/Q2FY27.json')).json(),lock)
  assert((await mcpCall('update_machine_dimension',changed,enabled)).isError)
  assert.equal((await f.store.list({prefix:'review-history/owner/EXAMPLE/'})).objects.length,2)
  const aliasPath='owner/EXAMPLEMANUFACTURING.json'
  const alias=structuredClone(patched)
  alias.plugs.A1[1]='Independent review'
  const revision={...changed,before:patched.machine[1],rating:4,comment:exampleAction(4)}
  await f.store.put(aliasPath,JSON.stringify({...alias,note:'Different report'}))
  assert((await call('update_machine_dimension',revision)).isError)
  await f.store.put(aliasPath,JSON.stringify(alias))
  assert((await mcpCall('update_machine_dimension',revision,enabled)).isError)
  const revised=await call('update_machine_dimension',revision)
  assert(!revised.isError,revised.content[0].text)
  const archive=await f.store.list({prefix:'review-history/owner/EXAMPLEMANUFACTURING/'})
  assert.equal(archive.objects.length,1)
  assert.deepEqual(await (await f.store.get(archive.objects[0].key)).json(),alias)
  alias.machine[1]=[4,revision.comment,'d']
  assert.deepEqual(await (await f.store.get(aliasPath)).json(),alias)
  const compared=await (await audit()).json()
  assert.equal(compared.verified,true)
  assert.equal(compared.aliases[0].verified,true)
  assert.deepEqual(compared.aliases[0].differences,['plugs'])
 }finally{f.close()}
})

import {coreRequest} from '../src/hosting/core.mjs'
import {reviewClock,action,reading,model} from '../src/domain/technical/core-monthly.mjs'
import {coreUI} from '../src/ui/core-review.mjs'
import {shift} from '../src/domain/technical/pulse-trial.mjs'
test('monthly review, IST boundaries and frozen history',()=>{
 new Function(coreUI.split('<script>')[1].split('</script>')[0])
 assert.equal(reviewClock(Date.parse('2026-12-31T18:30Z')).key,'dec2026')
 assert.equal(reviewClock(Date.parse('2027-01-31T18:30Z')).key,'jan2027')
 assert.equal(reviewClock(Date.parse('2027-01-07T18:30Z')).open,false)
 for(let i=0;i<=4;i++){
  assert.equal(action('Exit',i,true,false),'EXIT')
  assert.equal(action('Hold',i,false,true),i===4?'HOLD FULL':'HOLD')
  assert.equal(action('Add',i,false,true),i===4?'HOLD FULL':i?'ADD':'BUY')
  assert.equal(action('Add',i,true,true),i===4?'HOLD FULL':'HOLD')
  assert.equal(action(null,i,false,true),'')
 }
})
test('D1 monthly initialization, revision checks, correction and rollover',async t=>{
 const f=fixture();t.after(()=>f.close())
 for(const [month,version] of [['dec2026','pulse-2'],['jan2027',model]]){
  await f.store.put('pulse/owner/'+month+'.json',JSON.stringify({month,model:version,signals:{ABC:{status:'Add',letter:'A',green:true}}}))
 }
 const origin='https://example.test'
 const run=(body,day='2027-01-02')=>coreRequest(new Request(origin+'/core/review',body?{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({ticker:'ABC',cycle:day.slice(0,7),...body})}:{}),f.store,Date.parse(day),undefined,true)
 const initial={revision:null,mode:'initial',count:2}
 const a=await (await run(initial)).json()
 assert.equal(a.positions.ABC.count,2)
 assert.equal((await run(initial)).status,409)
 const b=await (await run({mode:'record',count:3,revision:a.revision})).json()
 assert.equal(b.positions.ABC.used,'2027-01')
 const add={mode:'record',count:4,revision:b.revision}
 assert.equal((await run(add)).status,409)
 assert.equal((await run(add,'2027-02-09')).status,409)
 assert.equal((await run(add,'2027-02-01')).status,200)
 const c=await (await run()).json()
 assert.equal(c.positions.ABC.count,4)
 assert.equal((await run({mode:'correct',count:3,revision:c.revision},'2027-02-01')).status,200)
 assert.equal((await (await f.store.get('core-tranches/owner/v1.json')).json()).events.length,4)
})
test('BSE fallback only with matching company, no hybrid series and no overwrite',async t=>{
 const f=fixture();t.after(()=>f.close())
 const origin='https://example.test',month='2027-01'
 const bars=delta=>Object.fromEntries(Array.from({length:28},(_,i)=>{
  const m=shift(month,i-27),close=100+i*delta
  return [m,{close,low:close-1,high:close+1,date:m+'-28'}]
 }))
 const index=bars(0),up=bars(2),down=bars(-1)
 assert.equal(reading(up,index,month).letter,'C')
 assert.equal(reading(down,index,month).status,'Exit')
 let calls=[]
 const feed=async s=>{calls.push(s);return s==='^NSEI'?index:s.endsWith('.NS')?{}:Object.assign({},up,{company:'ABC Ltd.'})}
 const run=company=>coreRequest(new Request(origin+'/core/review',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({mode:'refresh',company,cycle:'2027-02',ticker:'ABC',market:'NSE:ABC'})}),f.store,Date.parse('2027-02-01'),feed)
 assert.equal((await run('Another Ltd')).status,422)
 calls=[]
 assert.equal((await run('ABC Limited')).status,200)
 assert.deepEqual(calls,['^NSEI','ABC.NS','ABC.BO'])
 const doc=await (await f.store.get('pulse/owner/jan2027.json')).json()
 assert.equal(doc.signals.ABC.market,'BSE:ABC')
 assert.equal(doc.signals.ABC.status,'Add')
 assert.equal(doc.model,model)
 calls=[]
 await run('ABC Limited')
 assert.equal(calls.length,0)
})

test('BSE:NSE is retried but cannot generate a letter with insufficient history',async t=>{
 const f=fixture();t.after(()=>f.close())
 const origin='https://example.test'
 const seen=[]
 const result=await coreRequest(new Request(origin+'/core/review',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({mode:'refresh',cycle:'2027-02',ticker:'NSE',market:'BSE:NSE',company:'National Stock Exchange of India'})}),f.store,Date.parse('2027-02-01'),async s=>{
  seen.push(s)
  return {company:'National Stock Exchange of India Limited'}
 })
 assert.deepEqual(seen,['^NSEI','NSE.BO'])
 assert.equal(result.status,422)
 assert.equal(await f.store.get('pulse/owner/jan2027.json'),null)
})

import {portfolioRequest} from '../src/hosting/portfolios.mjs'
import {initialBooks,review,totals,change,balance} from '../src/domain/portfolio/core-book.mjs'
test('owner portfolio migration, batches, personal limits, monthly history and confirmed exits',async t=>{
 const f=fixture();t.after(()=>f.close())
 const origin='https://example.test'
 await f.store.put('core-tranches/owner/v1.json',JSON.stringify({positions:{MCX:{count:1,used:'2027-01'}}}))
 const run=(body,owner='123')=>portfolioRequest(new Request(origin+'/core/portfolios',body?{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),f.store,owner,Date.parse('2027-01-02'))
 let view=await (await run()).json()
 assert.equal(view.rows[0].count,1)
 assert.equal(view.rows[0].action,'VERIFY')
 const post=async(data,status=200)=>{
  const reply=await run({revision:view.revision,cycle:view.clock.cycle,id:view.selected,...data})
  const json=await reply.json()
  assert.equal(reply.status,status,json.message)
  if(status===200)view=json
 }
 await post({mode:'opening',ticker:'MCX',steps:1,price:100,qty:20,last:100,date:'2026-12-20'})
 await post({mode:'create',name:'Additional',capital:1000000})
 assert.equal(view.rows.length,0)
 const add=(...tickers)=>({mode:'include',picks:tickers.map(ticker=>({ticker,plan:'L'}))})
 await post(add('AAA','BBB','CCC'))
 await post(add('DDD','EEE'))
 assert.equal(view.rows.length,5)
 await post({...add('BAD'),revision:null},409)
 await post(add(...Array.from({length:21},(_,i)=>'S'+i)))
 assert.ok(view.stats.slots>view.limits.warn)
 await post(add('ABC','DEF','GHI','JKL','MNO'),400)
 assert.equal((await (await run()).json()).stats.slots,26)
 assert.equal((await (await run(undefined,'456')).json()).rows.length,0)
 await post({mode:'select',id:'core'})
 assert.equal(view.rows[0].average,100)
 await post({mode:'close',ticker:'MCX'},400)
 await post({mode:'close',ticker:'MCX',confirmed:true})
 assert.equal(view.rows.length,0)
 assert.equal(view.history[0].archived.lots[0].qty,20)
 assert.equal((await (await f.store.get('core-tranches/owner/v1.json')).json()).positions.MCX.count,1)
})
test('weighted cost, first week, 5% boundary, last purchase gate, exit before full and capacity',()=>{
 const b=initialBooks(),p=b.portfolios[0],clock=reviewClock(Date.parse('2027-01-02'))
 const signals={AAA:{status:'Add',close:105}}
 const apply=data=>change(b,{id:'core',...data},clock,signals,'2027-01-02')
 apply({mode:'include',picks:[{ticker:'AAA',plan:'L'}]})
 const act=()=>review(p,'AAA',clock,signals).action
 assert.equal(act(),'BUY')
 apply({mode:'opening',ticker:'AAA',steps:1,qty:10,price:100,last:100,date:'2026-12-01'})
 assert.equal(act(),'ADD')
 signals.AAA.close=104.99;assert.equal(act(),'HOLD')
 signals.AAA.close=105
 const buy={mode:'purchase',price:120,ticker:'AAA',qty:5,date:'2027-01-02'}
 apply(buy)
 assert.equal(act(),'HOLD')
 assert.throws(()=>apply(buy))
 assert.equal(balance(p.holdings.AAA).average,1600/15)
 const feb=reviewClock(Date.parse('2027-02-01'))
 signals.AAA.close=120
 assert.equal(review(p,'AAA',feb,signals).action,'HOLD')
 signals.AAA.close=121
 assert.equal(review(p,'AAA',feb,signals).action,'ADD')
 for(let i=0;i<14;i++)p.holdings['T'+i]={plan:'P',lots:[{steps:4,qty:20,price:5}]}
 assert.equal(totals(p).full,14)
 p.holdings.AAA.lots[0].steps=3
 assert.equal(review(p,'AAA',feb,signals).action,'HOLD')
 p.holdings.AAA.lots[0].steps=4
 assert.equal(act(),'HOLD FULL')
 signals.AAA.status='Exit'
 assert.equal(act(),'EXIT')
})
