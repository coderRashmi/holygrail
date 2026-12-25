import test from 'node:test'
import assert from 'node:assert/strict'
import {winnerPreviewV2,weightedSparkV2} from '../src/domain/portfolio/winner-v2.mjs'
const statuses=Object.fromEntries([...'MACHINE'].flatMap(l=>[1,2,3].map(i=>[l+i,'Neutral'])))
const set=(status,keys)=>keys.split(' ').forEach(k=>statuses[k]=status)
set('Live','A1 N1 E1 E2')
set('Watch','M2 A3 C1 C3 H1 N2 N3 E3')
set('Adverse','I2')
const row={complete:true,ticker:'ACUTAAS',quarter:8110,cap:'Mid',stage:'S2',sector:2,sectorName:'Chemicals',bucket:'Specialty',score:[9.2,8.2],businessRank:475,spark:{counts:[4,1,8],neutral:8,statuses}}
const run=rows=>winnerPreviewV2(rows,8110)
test('Q2 FY27 acceptance and immutable projection',()=>{
 const before=structuredClone(row)
 const [r]=run([row]).winners
 assert.deepEqual([r.live,r.watch,r.adverse,r.net,r.ratio.toFixed(2),r.gis,r.points.toFixed(2)],[6,7,-1,12,'1.17','Potential Growth Inflection','71.28'])
 assert.deepEqual(row,before)
})
test('capacity, ticker ties, precision and invalid inputs',()=>{
 const rows=Array.from({length:22},(_,i)=>({...row,ticker:String(i+10)})).reverse()
 const result=run(rows)
 assert.equal(result.winners.length,20)
 assert.deepEqual(result.waitlist.map(r=>r.ticker),['30','31'])
 assert.equal(run([row,{...row,ticker:'Z',score:[9.2001,8.2]}]).winners[0].ticker,'Z')
 for(const change of [{score:[null,8]},{spark:null},{businessRank:611},{quarter:null},{spark:{...row.spark,statuses:{...statuses,M1:'Unknown'}}}])
 assert.equal(run([{...row,...change}]).monitored[0].gis,'Assessment Pending')
 for(const change of [{quarter:8109},{stage:'S1'},{criticalRisk:true}])assert.equal(run([{...row,...change}]).monitored[0].gis,'Potential Growth Inflection')
})
test('all classifications and signed extremes',()=>{
 const all=s=>Object.fromEntries(Object.keys(statuses).map(k=>[k,s]))
 assert.equal(weightedSparkV2(all('Live')).net,30)
 assert.equal(weightedSparkV2(all('Adverse')).net,-30)
 assert.equal(weightedSparkV2(all('Watch')).ratio,null)
 const three={...all('Neutral'),M1:'Live',M3:'Live',A1:'Live'}
 assert.equal(weightedSparkV2(three).gis,'Established Growth')
 assert.equal(weightedSparkV2(all('Neutral')).gis,'Insufficient Momentum')
 const tie={...three,M2:'Watch',C1:'Watch',C2:'Watch'}
 assert.equal(weightedSparkV2(tie).gis,'Growth Execution')
 assert.equal(weightedSparkV2({...tie,H1:'Watch'}).gis,'Emerging Opportunity')
 const alt={...row,ticker:'ALT',spark:{statuses:tie,counts:[3,0,3],neutral:15}}
 const {reserves}=run([row,alt,{...alt,ticker:'B',bucket:'Other'}])
 assert.match(reserves[0].alternatives[0],/Same bucket/)
 assert.equal(reserves[1].alternatives.length,0)
})
