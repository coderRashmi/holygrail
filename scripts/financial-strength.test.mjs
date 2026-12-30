import assert from 'node:assert/strict'
import { financialStrength, compareStrength } from '../src/domain/assessment/financial-strength.mjs'
import { strengthProjection } from '../src/hosting/financial-strength.mjs'
import { strengthUI } from '../src/ui/financial-strength.mjs'
const x={ticker:'TEST',period:'Q2 FY 2027',baseline:[5,4,4,3,4,3,0,0],url:'https://example.org',debt0:100,debt:115,cash:15,equity:200,interest:5,ebit:40,cfo0:10,cfo:11,fcf:1}
const score=diff=>financialStrength({...x,...diff})
assert.deepEqual(score({}).pts,[0,.5,.5,.5,.5])
assert.deepEqual(score({debt:114,cash:0,ebit:15,cfo:10,fcf:0}).pts,[.25,.25,.25,.25,.25])
assert.equal(score({cash:null}),null)
assert.equal(score({equity:0}),null)
assert.equal(score({cfo0:-10}).pts[3],.25)
assert.equal(score({cfo:-1,fcf:-2}).pts[3],0)
assert.equal(score({bank:true}),null)
assert.equal(score({debt:100,cash:null}).bounded,true)
assert.equal(score({debt:100,cash:null}).total,2.5)
assert.equal(score({interest:0}).pts[2],.5)
assert.equal(compareStrength(x).four,7.9)
const index=new Map([['TEST',x]])
const v={ticker:'TEST',format:'TTI-V1',period:x.period,weekly:{stage:'S2'},cylinders:[[5,4],[4,3],[4,3],[0,0]]}
const before=JSON.stringify(v)
const updated=strengthProjection(v,index,true)
assert.equal(updated.cylinders.reduce((n,[a,b])=>n+3*a+2*b,0)/10,7.9)
assert.equal(strengthProjection(v,index,false).financialStrength.current,2)
assert.equal(JSON.stringify(v),before)
for(const diff of [{weekly:{stage:'S3'}},{period:'Q1'},{ticker:'OTHER'},{cylinders:[]}]) {
 const unrelated={...v,...diff}
 assert.equal(strengthProjection(unrelated,index,true),unrelated)
}
new Function(strengthUI().slice(8,-9))
console.log('Financial strength tests passed')
