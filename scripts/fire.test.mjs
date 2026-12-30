import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {fireCompute,fireStatus} from '../src/domain/intelligence/fire.mjs'
import {fireFetch} from '../src/hosting/fire.mjs'
import {fireWinnerUI} from '../src/ui/fire-winner.mjs'
const db=new DatabaseSync(':memory:')
for(const f of ['migrations/0003_fire_snapshots.sql','scripts/fire-tvs.sql','scripts/fire-tvs-update.sql']){
 const sql=readFileSync(f,'utf8')
 db.exec(sql)
 db.exec(sql)
}
assert.equal(db.prepare('SELECT count(*) AS n FROM fire_snapshots').get().n,3)
assert.equal(db.prepare("SELECT count(*) AS n FROM fire_snapshots WHERE json_extract(inputs,'$.epsEstimateSource') IS NOT NULL").get().n,0)
for(const [scores,state] of [[[25,25,25,9],'Warming up'],[[10,15,15,25],'Ignited'],[[10,15,15,24],'Warming up'],[[10,10,15,15],'Warming up'],[[10,10,10,19],'Off'],[[25,25,25,null],'Unverified']])
 assert.equal(fireStatus(scores).state,state)
const storage={prepare:query=>({bind:(...args)=>({all:()=>({results:db.prepare(query).all(...args)}),first:()=>db.prepare(query).get(...args)})})}
const get=path=>fireFetch(null,new Request('https://example.org/fire/'+path),{},storage)
const both=await (await get('summary')).json()
for(const [ticker,expected,total] of [['TVSMOTOR',[0,25,25,20],70],['EICHERMOT',[7,25,22,10],64]]){
 const input=JSON.parse(db.prepare("SELECT inputs FROM fire_snapshots WHERE model='UE01-v1.1' AND ticker=?").get(ticker).inputs)
 const result=fireCompute(input)
 assert.deepEqual(result.scores,expected)
 assert.equal(result.total,total)
 assert.deepEqual(both[ticker],{state:'Warming up',total})
 assert.deepEqual(await (await get(ticker+'/summary')).json(),both[ticker])
 const html=await (await get(ticker)).text()
 assert.ok(html.includes('Warming up')&&html.includes('Capital and earnings inputs'))
 input.now[0]=0
 assert.equal(fireCompute(input).state,'Unverified')
}
new Function(fireWinnerUI.split('<script>')[1].split('</script>')[0])
assert.ok(fireWinnerUI.includes("tile||interactive?'a':'span'")&&fireWinnerUI.includes("cell.append(pilotLink(ticker))"))
console.log('FIRE pilot passed')

const record={ticker:'TEST',name:'Sample & Co',url:'https://example.org',quote:'sample',basis:'standalone',
 annual:Array.from({length:5},(_,j)=>[120,30,5,20,60+j,5,50,4,5,2]),
 prev:[null,100,25],now:[null,120,30],forward:'Unknown plan',missing:'Unknown sales volume'}
const add=x=>db.prepare("INSERT INTO fire_snapshots VALUES (?, '2026-09-30','standalone','FIRE-S2-v1','2026-12-30',?,?)").run(x.ticker,x.url,JSON.stringify(x))
add(record)
add({...record,ticker:'BANK',bank:true,metrics:[[1,2,3,4],[2,3,4,5]]})
add({...record,ticker:'FULL',footprint:[30,20,40],prev:[20,100,25],now:[30,120,30],eps:10,price:100})
const batch=await (await get('summary')).json()
assert.equal(batch.TEST.total,null)
assert.equal(batch.TEST.count,8)
assert.equal(batch.BANK.count,0)
assert.equal(batch.FULL.count,12)
assert.equal(batch.FULL.scenario,true)
assert.equal(batch.TVSMOTOR.total,70)
assert.equal((await get('UNKNOWN')).status,404)
for(const key of ['TEST','BANK','FULL','coverage']){
 const html=await (await get(key)).text()
 assert.ok(html.includes('Winner Portfolio'))
 assert.ok(!html.includes('undefined'))
}
