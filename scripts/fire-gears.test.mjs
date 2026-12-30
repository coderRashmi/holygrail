import assert from 'node:assert/strict'
import {gearCompute,gearLevel,gearSeries,gearBand} from '../src/domain/intelligence/fire-gears.mjs'
import {fireFetch} from '../src/hosting/fire.mjs'
import {fireWinnerUI} from '../src/ui/fire-winner.mjs'
for(const [s,b] of [[[1,1,1],'G1'],[[2,2,2],'G2'],[[5,5,1],'G3'],[[5,5,3],'G4'],[[4,4,5],'G5'],[[null,4,5],'N']])assert.equal(gearLevel(s).base,b)
assert.deepEqual([9,10,15,20,30].map(gearBand),[1,2,3,4,5])
const x={reviewed:'2026-12-30',ticker:'DEMO',name:'A & B',basis:'standalone',lens:'industrial',fy:2026,lag:1,period:'2026-09-30',annual:[1,2,3,4,5].map(j=>[100*j,10*j*j,1,20,60*j,10,1,2,3,1])}
assert.equal(gearCompute(x).gear,'G5')
const prior={...x,period:'2026-06-30'}
const low={...x,annual:x.annual.map(v=>[v[0],4,...v.slice(2)])}
assert.match(gearSeries([low,prior])[0].move,/G5 → G[12]/)
const evidence={pass:true,note:'Verified',source:'https://example.org'}
const bad={...low,reverse:Array(6).fill(evidence),postRampQuarters:4}
assert.equal(gearCompute(bad).gear,'R')
assert.notEqual(gearCompute({...bad,postRampQuarters:3}).gear,'R')
assert.notEqual(gearCompute({...bad,reverse:bad.reverse.slice(1)}).gear,'R')
assert.equal(gearCompute({...x,annual:Array(5).fill(x.annual[0])}).gear,'N')
assert.equal(gearCompute({...x,lens:'bank',annual:x.annual.map(v=>[v[1],1,v[0]])}).scores[0],5)
const db={prepare:()=>({bind:()=>({all:()=>({results:[x,prior].map(v=>({ticker:v.ticker,inputs:JSON.stringify(v),period_end:v.period}))})})})}
for(const p of ['DEMO','coverage','summary','DEMO/summary']){
 const res=await fireFetch(null,new Request('https://test.invalid/fire/'+p),{},db)
 const body=await res.text()
 assert.equal(res.status,200)
 assert.match(body,/G5/)
 assert.doesNotMatch(body,/undefined|NaN|Infinity/)
}
assert.ok(fireWinnerUI.includes('gearLegend'))
console.log('FIRE gears passed')

assert.ok(fireWinnerUI.includes('/fire/summary?model=FIRE-GEAR-1'))
const makeTile=new Function('snapshots','document','icons','labels','const canon=t=>t;'+fireWinnerUI.slice(fireWinnerUI.indexOf('function pilotLink'),fireWinnerUI.indexOf('function companyFire'))+';return pilotLink("TVSMOTOR")')
const mock={createElement:()=>({dataset:{},setAttribute(){}})}
const tile=v=>makeTile({TVSMOTOR:v},mock,{N:'neutral',G5:'five'},{N:'Neutral',G5:'Exceptional'})
assert.equal(tile({total:70,state:'Warming up'}).innerHTML,'neutral')
assert.ok(!tile({total:70}).title.includes('70/15'))
assert.equal(tile({total:15,gear:'G5',scores:[5,5,5]}).innerHTML,'five')
