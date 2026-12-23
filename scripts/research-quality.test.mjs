import test from 'node:test'
import assert from 'node:assert/strict'
import {preflight,rules} from './research-quality.mjs'
import {exampleAction} from './action-fixture.mjs'
import app from '../worker/index.js'

function fixture(){
 const v=structuredClone(rules.vTemplate)
 Object.assign(v,{company:'Example Manufacturing',ticker:'EXAMPLE',date:'2026-12-16',scope:'Consolidated',bucket:'Equipment',sector:'Industrials',quarterCap:'Small',
  weekly:{stage:'S2',weeks:35,trend:'Uptrend',checked:'2026-12-16'},debtReview:{basis:'gross',start:100,end:80,outlook:3},
  note:'Source [q] covers segment sales and financial results. The launch date is undisclosed.',
  metrics:rules.thesisLabels.map((s,i)=>s+' — '+[
   'Example sells filters to truck manufacturers.','Truck filters supplied 70% of Q2 sales.','Replacement orders increased as distributors restocked.',
   'A second plant awaits customer qualification.','Q2 revenue rose 12% year on year.','Inventory growth could absorb operating cash.','Check repeat orders in the Q3 filing.'
  ][i]).join(' · ')})
 for(const id in v.sources)v.sources[id]=['Example filing','https://example.org/'+id]
 const points='Filter shipments rose 12%.|Two distributors began ordering filters.|Check whether repeat orders grow next quarter.'
 const future='Management expects 10% growth.|The pilot needs customer approval.|Check deliveries in the next filing.'
 v.machine=v.machine.map((_,i)=>[4,i===1?exampleAction(4):points,'q'])
 v.cylinders=v.cylinders.map(()=>[4,3,points,future,'q'])
 for(const id in v.plugs)v.plugs[id]=['Watch',points,'q']
 v.business=v.business.map((_,i)=>[i===18?2:1,'The company manufactures replacement filters.'])
 return v
}
test('ordinary assessment guide includes V2 before the unmodified TTI-V1 template',async()=>{
 const res=await app.fetch(new Request('https://example.org/mcp',{method:'POST',body:JSON.stringify({id:1,method:'tools/call',params:{name:'assessment_guide',arguments:{company:'EXAMPLE'}}})}),{})
 const text=(await res.json()).result.content[0].text
 assert.match(text,/FreedomBits Research Quality Standard V2/)
 assert.match(text,/Onboarding\./)
 assert.match(text,/Refresh\./)
 assert.deepEqual(JSON.parse(text.split('\n').at(-1).split(' After research call')[0]).vTemplate,rules.vTemplate)
})
test('complete preflight uses approved totals without mutating input',()=>{
 const v=fixture(),before=structuredClone(v),result=preflight(v)
 assert.deepEqual(result.errors,[])
 assert.deepEqual(v,before)
 assert.equal(result.totals.machine,8)
 assert.equal(result.totals.four,7.2)
 assert.equal(result.totals.statuses.Watch,21)
 assert.equal(result.totals.business,rules.statsV1(v).total)
 assert(result.warnings.some(s=>s.includes('Repeated')))
})
test('invalid counts, sources, dates, totals inputs and contradictory technical fields fail',()=>{
 for(const mutate of [v=>delete v.plugs.A3,v=>v.plugs.M1[0]='Unknown',v=>v.machine[0][2]='x',v=>v.sources.q[1]='https://',v=>v.date='2026-02-30',v=>v.business[18][0]=1,v=>v.cylinders[3][0]=1,v=>v.weekly.stage='S3',v=>v.metrics='Sales rose.',v=>v.note='Results [x].']){
  const v=fixture()
  mutate(v)
  assert(preflight(v).errors.length,mutate.toString())
 }
})
test('scoped review ignores unrelated historical content and flags editorial risks',()=>{
 const v=fixture()
 delete v.machine
 delete v.cylinders
 const path='plugs.M1'
 v.plugs.M1[1]='Management expects 12% growth.|The announced pilot recognised revenue immediately.|Check shipments in the next quarter.'
 const result=preflight(v,path)
 assert.deepEqual(result.errors,[])
 assert(result.warnings.some(s=>s.includes('revenue recognition')))
 assert(result.warnings.some(s=>s.includes('Watch')))
 assert(preflight(v,'plugs.Z1').errors.length)
 for(const text of ['Sales 10%','Sales were ₹ crore.','Revenue grew 10%% today.','The filter &amp; pump division grew.','The <b>filter</b> line grew.','Orders increased by 20%…']){
  v.plugs.M1[1]=text+'|The business added 2 customers.|Check whether both renew next year.'
  assert(preflight(v,path).errors.length,text)
 }
})
test('V2 overview exposes all seven sections, including escaped expandable text',()=>{
 const v=fixture()
 v.metrics=v.metrics.replace('Truck filters','Truck & <test> filters')
 const html=rules.companySummary(v,'EXAMPLE')
 assert.match(html,/<details>/)
 assert.match(html,/Truck &#38; &#60;test&#62; filters/)
 for(const label of rules.thesisLabels)assert(html.includes(label))
 assert.doesNotMatch(rules.companySummary({metrics:'Sales rose 10%.'},'EXAMPLE'),/<details>/)
})
