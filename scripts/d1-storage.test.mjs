import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {createD1ObjectStore} from '../src/server/storage/d1-object-store.mjs'
import {createExternalWorker} from '../src/hosting/cloudflare.mjs'
import app from '../worker/index.js'

// Real SQLite exercises the migration and the SQL operations used by D1.
// This does not contact or write to the user's remote database.
const migration=readFileSync(new URL('../migrations/0001_object_store.sql',import.meta.url),'utf8')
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
const goodCtx={access:{aud:'test-aud',getIdentity:async()=>({email:'owner@example.test'})}}
const envFor=db=>({DB:db,ACCESS_AUD:'test-aud',OWNER_EMAIL:'owner@example.test',STAGING_ORIGIN:origin})
test('external boundary fail-closed for spoofed headers, wrong access/app identities and cross-origin calls',async()=>{
 const f=fixture()
 try{
  const worker=createExternalWorker({fetch:async(req,env)=>Response.json({user:req.headers.get('oai-authenticated-user-id'),hasStore:!!env.BUCKET})})
  const request=new Request(origin+'/?q=EXAMPLE',{headers:{'oai-authenticated-user-id':'attacker'}})
  assert.equal((await worker.fetch(request,envFor(f.db),{})).status,403)
  assert.equal((await worker.fetch(request,{},goodCtx)).status,503)
  assert.equal((await worker.fetch(request,envFor(f.db),{access:{...goodCtx.access,aud:'wrong'}})).status,403)
  assert.equal((await worker.fetch(request,envFor(f.db),{access:{...goodCtx.access,getIdentity:async()=>({email:'other@example.test'})}})).status,403)
  assert.equal((await worker.fetch(new Request('https://different.example.test/'),envFor(f.db),goodCtx)).status,403)
  const result=await worker.fetch(request,envFor(f.db),goodCtx)
  assert.deepEqual(await result.json(),{user:'owner',hasStore:true})
  const unsafe=new Request(origin+'/mcp',{method:'POST',headers:{origin:'https://other.example'},body:'{}'})
  assert.equal((await worker.fetch(unsafe,envFor(f.db),goodCtx)).status,403)
 }finally{f.close()}
})
test('existing company assessment and granular MACHINE update run through D1 without changing other domains',async()=>{
 const f=fixture(),worker=createExternalWorker(app),env=envFor(f.db)
 try{
  const call=async(name,args)=>(await (await worker.fetch(new Request(origin+'/mcp',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({id:1,method:'tools/call',params:{name,arguments:args}})}),env,goodCtx)).json()).result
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
  const rankings=await worker.fetch(new Request(origin+'/rankings'),env,goodCtx)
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
