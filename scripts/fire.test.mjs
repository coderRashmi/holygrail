import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {fireCompute,fireStatus} from '../src/domain/intelligence/fire.mjs'
import {fireFetch} from '../src/hosting/fire.mjs'
import {fireWinnerUI} from '../src/ui/fire-winner.mjs'
const db=new DatabaseSync(':memory:')
for(const f of ['migrations/0003_fire_snapshots.sql','scripts/fire-tvs.sql']){
 const sql=readFileSync(f,'utf8')
 db.exec(sql)
 db.exec(sql)
}
assert.equal(db.prepare('SELECT count(*) AS n FROM fire_snapshots').get().n,1)
const pilot=JSON.parse(db.prepare('SELECT inputs FROM fire_snapshots').get().inputs)
const result=fireCompute(pilot)
assert.equal(result.total,null)
assert.equal(result.state,'Unverified')
assert.equal(Math.round(result.blended[0].profitPerUnit),11563)
for(const [scores,state] of [[[25,25,25,9],'Warming up'],[[10,15,15,25],'Ignited'],[[10,15,15,24],'Warming up'],[[10,10,15,15],'Warming up'],[[10,10,10,19],'Off'],[[25,25,25,null],'Unverified']])
 assert.equal(fireStatus(scores).state,state)
assert.equal(fireCompute({...pilot,verified:{epsCagr:21,years:7,priceCagr:21,wacc:10,roiic:25,reinvestment:80,roic:25,meanRoic:20,peerPercentile:80,unitProfit:120,priorUnitProfit:100,fixedUnit:80,prevFixedUnit:100}}).total,100)
const storage={prepare:query=>({bind:(...args)=>({first:()=>db.prepare(query).get(...args)})})}
const request=path=>new Request('https://example.org'+path)
const page=await fireFetch(null,request('/fire/TVSMOTOR'),{},storage)
assert.match(await page.text(),/19,19,005/)
assert.deepEqual(await (await fireFetch(null,request('/fire/TVSMOTOR/summary'),{},storage)).json(),{state:'Unverified',total:null})
const home=await fireFetch({fetch:()=>new Response('<html></html>',{headers:{'Content-Type':'text/html'}})},request('/'),{},storage)
assert.ok((await home.text()).includes(fireWinnerUI))
new Function(fireWinnerUI.split('<script>')[1].split('</script>')[0])
const enrich=readFileSync('scripts/fire-tvs-update.sql','utf8')
db.exec(enrich)
db.exec(enrich)
const data=JSON.parse(db.prepare('SELECT inputs FROM fire_snapshots').get().inputs)
assert.deepEqual(data.prior.units,pilot.prior.units)
const enriched=fireCompute(data)
assert.equal(enriched.rows[0][0].pts,10)
assert.equal(enriched.estimate.cagr.toFixed(2),'29.10')
assert.equal(enriched.total,null)
const text=await (await fireFetch(null,request('/fire/TVSMOTOR'),{},storage)).text()
for(const field of ['163.71','805.55','76.09','Arihant estimate','Unverified','/?company=TVSMOTOR'])assert.ok(text.includes(field),field)
assert.match(fireWinnerUI,/firePair/)
assert.match(fireWinnerUI,/fireDot/)
console.log('FIRE pilot OK')
