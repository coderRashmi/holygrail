import {pilotWeights} from '../src/domain/assessment/rule-catalog.mjs'
import {machineTotal,machineContributions} from '../src/domain/assessment/scoring.mjs'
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
 assert.equal(result.revisedAtCurrentWeights,8)

 assert.deepEqual(rows,before)
})

test('only H funds C and the overall maximum remains ten',()=>{
 assert.deepEqual(pilotWeights,[10,10,20,15,15,10,20])
 const rows=Array.from({length:7},()=>[5])
 assert.deepEqual(machineContributions(rows),[1,1,2,1.5,1.5,1,2])
 for(let c=0;c<=5;c++)for(let h=0;h<=5;h++){
  rows[2]=[c]
  rows[3]=[h]
  const v=previewMoat(rows,{existence:1})
  assert.ok(Math.abs(v.current-v.previous-(c-h)/10)<1e-10)
  assert.equal(v.current,machineTotal(rows))
 }
})
