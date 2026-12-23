import {exampleAction} from './action-fixture.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {pilotWeights} from '../src/domain/assessment/rule-catalog.mjs'
import {machineTotal,machineContributions,cylinderScore,businessTotal,verdict,debtPair} from '../src/domain/assessment/scoring.mjs'
import {createRankingEngine} from '../src/domain/portfolio/selection-engine.mjs'
import {selectWinners} from '../src/domain/portfolio/winner-engine.mjs'
test('MACHINE weights, contributions and one-dimension delta',()=>{
 assert.equal(pilotWeights.reduce((a,b)=>a+b),100)
 const rows=Array.from({length:7},()=>[5])
 assert.equal(machineTotal(rows),10)
 assert.equal(machineContributions(rows).reduce((a,b)=>a+b),10)
 const revised=rows.map((r,i)=>i===1?[4]:r)
 assert.equal(machineTotal(revised),9.8)
 assert.equal(machineTotal(rows),10)
})
test('Four Cylinders and debt evidence rules',()=>{
 assert.equal(cylinderScore([[5,5],[5,5],[5,5],[5,5]]),10)
 assert.equal(cylinderScore([[5,5],[5,5],[5,5],[null,0]]),10)
 assert.deepEqual(debtPair({basis:'immaterial'}),[5,5])
 assert.deepEqual(debtPair({basis:'gross',start:100,end:80,outlook:3}),[4,3])
 assert.deepEqual(debtPair({basis:'gross',start:100,end:120,outlook:3}),[0,0])
 assert.throws(()=>debtPair({basis:'gross',start:100,end:0,outlook:3}))
})
test('business choices and legacy spark verdict translations',()=>{
 assert.equal(businessTotal([[2],[1]],[[null,null,[[null,1],[null,8]]],[null,null,[[null,10]]]]),18)
 assert.equal(verdict('Emerging'),'Watch')
 assert.equal(verdict('Unverified'),'Neutral')
 assert.equal(verdict('Live'),'Live')
})
const deps={snapshot:r=>r.weekly,capOf:r=>r.quarterCap}
const rows=Array.from({length:33},(_,i)=>({complete:true,ticker:'T'+i,company:'Name '+i,sector:i%5,bucket:'Group '+i,weekly:{stage:'S2',checked:'2026-12-20',weeks:8},score:[7,8,0,5],businessRank:500-i,quarterCap:['Large','Mid','Small'][i%3],spark:{counts:[5,1,10],neutral:5}}))
test('ranker honors stages and quotas without mutating input',()=>{
 const {rollingTwenty,stageNumber}=createRankingEngine(deps)
 assert.equal(stageNumber('S2'),2)
 assert.equal(stageNumber('unknown'),null)
 const before=JSON.stringify(rows)
 const result=rollingTwenty(rows)
 assert.equal(result.rows.length,20)
 assert.equal(result.provisional,false)
 assert.equal(JSON.stringify(rows),before)
})
test('locked winner selection is preserved even when scores change',()=>{
 const config={...deps,sectors:['A','B','C','D','E'],lockedRows:(keys,list)=>keys.map(k=>list.find(r=>r.ticker===k)).filter(Boolean)}
 const original=selectWinners(rows,config)
 const selectionLock={ranked:original.ranked.map(r=>r.ticker),winners:original.winners.map(r=>r.ticker)}
 assert.equal(original.winners.length,14)
 const updated=selectWinners(rows.map((r,i)=>({...r,businessRank:400+i})),{...config,selectionLock})
 assert.deepEqual(updated.winners.map(r=>r.ticker),selectionLock.winners)
 assert.deepEqual(updated.ranked.map(r=>r.ticker),selectionLock.ranked)
})
import {machineRevision} from '../src/domain/assessment/machine-revision.mjs'
test('a scoped MACHINE revision changes only its row and appends new evidence sources',()=>{
 const prior={format:'TTI-V1',period:'Q2 FY 2027',date:'2026-12-20',machine:Array.from({length:7},()=>[4,'Original evidence','a']),sources:{a:['Original','https://example.org/a']},cylinders:[[4,3]],plugs:{A1:['Watch']},business:[[1]],weekly:{stage:'S2'},note:'Unchanged'}
 const patch={dimension:'A',period:prior.period,priorDate:prior.date,before:prior.machine[1],rating:5,comment:exampleAction(5),sourceIds:'ab',sources:{b:['New filing','https://example.org/b']}}
 const revised=machineRevision(prior,patch)
 assert.deepEqual(revised,{...prior,machine:prior.machine.map((r,i)=>i===1?[5,patch.comment,'ab']:r),sources:{...prior.sources,...patch.sources}})
 assert.equal(prior.machine[1][0],4)
 assert.throws(()=>machineRevision(revised,patch),/refresh/)
 assert.throws(()=>machineRevision(prior,{...patch,sources:{a:['Overwrite','https://example.org/c']}}),/source/)
 assert.throws(()=>machineRevision(prior,{...patch,sourceIds:'z'}),/source/)
})

import {actionScore,validateAction} from '../src/domain/assessment/machine-revision.mjs'
test('Action uses equal weights and never coerces missing evidence to zero',()=>{
 assert.equal(pilotWeights[1],10)
 for(const [a,b,c] of [[2,3,3],[3,2,3],[3,3,2]])assert.equal(actionScore(a,b,c),3)
 assert.equal(actionScore(2,2,3),2)
 assert.equal(actionScore(0,0,0),0)
 for(const invalid of [null,undefined,-1,6,1.5,'4'])assert.throws(()=>actionScore(3,invalid,3))
})
test('Action requires three ordered scored comments and the recorded stage',()=>{
 const valid=exampleAction(4).replace('(4/5)','(3/5)')
 validateAction(4,valid,'S2')
 assert.throws(()=>validateAction(3,valid,'S2'))
 for(const bad of [valid+'|Extra sentence.',valid.replace('Ownership','Market'),valid.replace('Advancing','Basing'),valid.replace('Stage 2 (Advancing)','S2'),valid.replace('(3/5)',''),valid.replace('Example','Shaktimaan')])
  assert.throws(()=>validateAction(4,bad,'S2'))
})

test('all seven MACHINE commands preserve every unrelated field and ignore extra payloads',()=>{
 const prior={format:'TTI-V1',period:'Q2 FY 2027',date:'2026-12-16',weekly:{stage:'S2'},machine:Array.from({length:7},()=>[2,'Existing evidence','a']),sources:{a:['Report','https://example.org']},plugs:{A1:['Live']},business:[[2]],cylinders:[[3,4]],note:'Keep'}
 const snapshot=structuredClone(prior)
 for(const [i,dimension] of [...'MACHINE'].entries()){
  const comment=dimension==='A'?exampleAction(3):'Sales rose 8%.|Costs fell 4%.|Orders rose 7%.'
  const next=machineRevision(prior,{dimension,period:prior.period,priorDate:prior.date,before:prior.machine[i],rating:3,comment,sourceIds:'a',plugs:{},business:[],machine:[],note:'Replace'})
  const expected=structuredClone(snapshot)
  expected.machine[i]=[3,comment,'a']
  assert.deepEqual(next,expected)
  assert.deepEqual(prior,snapshot)
 }
})
