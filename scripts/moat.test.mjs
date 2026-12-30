import {test} from 'node:test'
import assert from 'node:assert/strict'
import {moatRating,previewMoat} from '../src/domain/assessment/moat.mjs'
test('durability requires measured protection and complete tests',()=>{
 const yes={existence:2,persistence:true,barrier:true,resilience:true}
 assert.equal(moatRating(yes),5)
 assert.equal(moatRating({...yes,resilience:false}),4)
 assert.equal(moatRating({...yes,existence:1}),1)
 assert.equal(moatRating({...yes,existence:0}),0)
 assert.equal(moatRating({...yes,barrier:null}),null)
 assert.equal(moatRating({}),null)
 assert.throws(()=>moatRating({...yes,resilience:'false'}))
})
test('preview isolates the new rating and weight without mutating the report',()=>{
 const rows=Array.from({length:7},()=>[5])
 const before=structuredClone(rows)
 const result=previewMoat(rows,{existence:0})
 assert.equal(result.current,10)
 assert.equal(result.revisedAtCurrentWeights,8.5)
 assert.ok(Math.abs(result.previewAt20Percent-8)<1e-10)
 assert.deepEqual(rows,before)
})
