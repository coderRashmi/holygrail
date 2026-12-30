import assert from 'node:assert/strict'
import {rankFundamentals} from '../src/domain/intelligence/ipr2.mjs'
import {fireWinnerUI} from '../src/ui/fire-winner.mjs'
const a={ticker:'AAA',iprPeriod:'Q2 FY 2027',iprChoices:[1,2,1,1,1],machine:10,four:10}
const fire={period:'2026-09-30',gear:'G5',total:15,scores:[5,5,5]}
const score=(row={},snapshot={})=>rankFundamentals([{...a,...row}],{AAA:{...fire,...snapshot}})[0]
assert.equal(score().iprScore,100)
assert.deepEqual(score().iprInfo.parts,[35,25,25,15])
assert.equal(score({ips:-30,spark:{counts:[0,21,0]},pulse:'Exit',businessRank:0,value:0}).iprScore,100)
assert.equal(score({iprChoices:[3,1,4,2,2]}).iprScore,88)
assert.equal(score({four:7.55}).iprScore,93.88)
assert.equal(score({},{gear:'R'}).iprScore,75)
const neutral={...fire,gear:'N',total:null,scores:[3,null,4]}
assert.equal(score({},neutral).ipr,1)
assert.equal(score({},neutral).iprScore,75)
assert.equal(score({four:null},neutral).ipr,null)
assert.equal(score({},{...neutral,period:'2026-06-30'}).ipr,null)
const basket=[a,{...a,ticker:'CCC',four:9},{...a,ticker:'BBB',four:6,machine:6}]
const compare=rankFundamentals(basket,{AAA:neutral,CCC:neutral,BBB:{...fire,gear:'G1',scores:[1,1,1],total:3}})
assert.deepEqual(compare.map(r=>[r.ticker,r.ipr,r.iprScore]),[['BBB',1,57.25],['AAA',2,75],['CCC',3,72.5]])
const next=rankFundamentals(basket.map(r=>({...r,iprPeriod:'Q3 FY 2027'})),{AAA:{...fire,period:'2026-12-31'},BBB:{...fire,period:'2026-12-31'},CCC:{...neutral,period:'2026-12-31'}})
assert.deepEqual(next.map(r=>r.ticker),['AAA','BBB','CCC'])
assert.equal(next[0].iprScore,100)
assert.equal(score({},{period:'2026-06-30'}).ipr,null)
assert.equal(score({iprPeriod:'Q4 FY 2027'},{period:'2027-03-31'}).iprScore,100)
for(const row of [{machine:null},{four:NaN},{iprChoices:[1]},{iprPeriod:null}])assert.equal(score(row).ipr,null)
const rows=[{...a,ticker:'MISSING'},{...a,ticker:'BBB'},a,{...a,ticker:'GVT&D',four:7}]
const sorted=rankFundamentals(rows,{AAA:fire,BBB:fire,GVTD:fire})
assert.deepEqual(sorted.map(x=>[x.ticker,x.ipr]),[['AAA',1],['BBB',2],['GVT&D',3],['MISSING',null]])
assert.equal(rows[0].ticker,'MISSING')
const js=fireWinnerUI.split('<script>')[1].split('</script>')[0]
new Function(js)
assert.match(js,/IPR 2\.0/)
console.log('IPR 2.0 scoring, isolation, completeness, dates, ties and browser script passed')
