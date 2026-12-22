import {exampleAction} from './action-fixture.mjs'
import assert from 'node:assert/strict'
import site from '../worker/index.js'
const map=new Map()
let revision=0
const env={BUCKET:{
 async get(key){const item=map.get(key);return item?{etag:item.etag,customMetadata:item.customMetadata,json:async()=>JSON.parse(item.body),text:async()=>item.body}:null},
 async put(key,body,options={}){const old=map.get(key);if(options.onlyIf?.etagMatches&&old?.etag!==options.onlyIf.etagMatches)return null;const item={body,etag:String(++revision),customMetadata:options.customMetadata};map.set(key,item);return item}
}}
const call=async(name,args,user='u')=>(await (await site.fetch(new Request('https://test/mcp',{method:'POST',headers:user?{'oai-authenticated-user-id':user}:{},body:JSON.stringify({id:1,method:'tools/call',params:{name,arguments:args}})}),env)).json()).result
const guide=(await call('assessment_guide',{company:'EXAMPLE'})).content[0].text
const {vTemplate}=JSON.parse(guide.split('\n').at(-1).split(' After research call')[0])
const points='Sales grew 30%.|Earnings rose 15%.|Volume rose 5%.'
const draft={...vTemplate,company:'Example Manufacturing',ticker:'EXAMPLE',date:'2026-12-16',scope:'Consolidated',bucket:'Equipment',sector:'Industrials',quarterCap:'Small',weekly:{stage:'S2',weeks:35,trend:'Uptrend',checked:'2026-12-16'},sources:Object.fromEntries(Object.keys(vTemplate.sources).map(k=>[k,[k,'https://example.org/'+k]])),machine:vTemplate.machine.map((_,i)=>[4,i===1?exampleAction(4):points,'d']),cylinders:vTemplate.cylinders.map(()=>[4,3,points,points,'q']),debtReview:{basis:'gross',start:100,end:80,outlook:3},plugs:Object.fromEntries(Object.keys(vTemplate.plugs).map(k=>[k,['Neutral',points,'c']])),business:vTemplate.business.map((_,i)=>[i===18?2:1,'Evidence from the company'])}
assert(!(await call('save_assessment',{company:'EXAMPLE',report:JSON.stringify(draft)})).isError)
const before=await (await env.BUCKET.get('u/EXAMPLE.json')).json()
const read=await call('get_machine_dimension',{company:'EXAMPLE',dimension:'A'})
assert(!read.isError,read.content[0].text)
const {period,priorDate,before:row}=JSON.parse(read.content[0].text)
const patch={company:'EXAMPLE',dimension:'A',period,priorDate,before:row,rating:5,comment:exampleAction(5),sourceIds:'d'}
assert((await call('update_machine_dimension',patch,'another-user')).isError)
assert((await call('update_machine_dimension',patch,null)).isError)
const result=await call('update_machine_dimension',patch)
assert(!result.isError,result.content[0].text)
const after=await (await env.BUCKET.get('u/EXAMPLE.json')).json()
assert.deepEqual(after,{...before,machine:before.machine.map((r,i)=>i===1?[5,patch.comment,'d']:r)})
assert.equal(JSON.parse(result.content[0].text).machineScore,8.2)
assert.deepEqual(await (await env.BUCKET.get('u/EXAMPLEMANUFACTURING.json')).json(),after)
assert.equal([...map.keys()].filter(k=>k.startsWith('review-history/')).length,1)
assert((await call('update_machine_dimension',patch)).isError)
assert.equal([...map.keys()].filter(k=>k.startsWith('review-history/')).length,1)
console.log('PASS: authenticated narrow MACHINE revision, archive, alias consistency, stale write rejection and unchanged other sections')
