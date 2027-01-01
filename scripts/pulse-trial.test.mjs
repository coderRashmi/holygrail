import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {decide,evaluate,shift} from '../src/domain/technical/pulse-trial.mjs'
import {marketSymbol,monthlyBars} from './pulse-data.mjs'

test('only green XYZ strictly below Nifty changes',()=>{
  for(const green of [true,false]) for(const group of ['ABC','XYZ']) for(const spread of [-1,0,1]){
    const result=decide(green,group,spread)
    const expected=group==='ABC'?(green?'Add':'Hold'):(!green||spread<0?'Exit review':'Hold')
    assert.equal(result.revised,expected)
    assert.equal(result.changed,result.baseline!==expected)
  }
  assert.throws(()=>decide(true,'XYZ',NaN))
})

function bars(data){
  return Object.fromEntries(Object.entries(data).map(([m,close])=>[m,{date:m+'-28',close}]))
}
const index=bars({'2024-12':100,'2025-01':100,'2025-11':120,'2025-12':108,'2026-01':120})
const stock=bars({'2024-12':100,'2025-01':100,'2025-11':150,'2025-12':120,'2026-01':132})

test('ties, annual boundary, missing candles and all letters',()=>{
  for(const letter of 'ABCXYZ'){
    assert.equal(evaluate(stock,index,'2025-12',letter).changed,'XYZ'.includes(letter))
  }
  const tied=bars({'2024-12':100,'2025-01':100,'2025-11':150,'2025-12':135})
  assert.equal(evaluate(tied,index,'2025-12','X').revised,'Hold')
  assert.equal(evaluate(index,index,'2025-12','X').green,false)
  assert.throws(()=>evaluate(stock,index,'2025-12','?'))
  assert.throws(()=>evaluate(stock,index,'2025-12'))
  assert.throws(()=>evaluate({...stock,'2025-12':{date:'2025-12-25',close:120}},index,'2025-12','X'))
})

test('RSI estimates are labelled and future prices cannot change a signal',()=>{
  const s=bars(Object.fromEntries(Array.from({length:61},(_,i)=>[shift('2025-12',i-60),100+i])))
  const r=evaluate(s,index,'2025-12')
  assert.equal(r.source,'RSI estimate')
  assert.equal(r.rsi,100)
  assert.deepEqual(evaluate({...s,'2026-01':{close:1}},index,'2025-12'),r)
})

test('exchange mapping and final trading session',()=>{
  assert.equal(marketSymbol('NSE:BAJAJ_AUTO'),'BAJAJ-AUTO.NS')
  assert.equal(marketSymbol('BSE:ASMTEC'),'ASMTEC.BO')
  const series=monthlyBars({meta:{currency:'INR',symbol:'X.NS'},
    timestamp:[0,86400],indicators:{quote:[{close:[22,23]}]}},'X.NS')
  assert.equal(series['1970-01'].close,23)
})

test('command preserves first roster, retries gaps and follows departed names',t=>{
  const dir=mkdtempSync(join(tmpdir(),'pulse-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const put=(name,data)=>writeFileSync(join(dir,name+'.json'),JSON.stringify(data))
  const get=name=>JSON.parse(readFileSync(join(dir,'out',name+'.json')))
  const run=(month,status=0)=>{
    const result=spawnSync(process.execPath,['scripts/winner-pulse.mjs',month],{
      env:{...process.env,PULSE_DATA:dir,PULSE_HOME:join(dir,'out')},encoding:'utf8'})
    assert.equal(result.status,status,result.stderr)
  }
  put('%5ENSEI',index)
  put('2025-12',[{ticker:'AAA',symbol:'NSE:AAA'}])
  put('2026-01',[{ticker:'BBB',symbol:'NSE:BBB'}])
  put('letters',{'2025-12':{'NSE:AAA':'Z'},'2026-01':{'NSE:BBB':'B'}})
  run('2025-12',2)
  assert.ok(get('2025-12-partial').rows[0].error)
  put('AAA.NS',stock)
  put('BBB.NS',stock)
  run('2025-12')
  const original=get('2025-12')
  put('2025-12',[])
  run('2025-12')
  assert.deepEqual(get('2025-12'),original)
  run('2026-01')
  const [row]=get('2026-01-outcomes')
  assert.equal(row.symbol,'NSE:AAA')
  assert.ok(Math.abs(row.stockPct-10)<1e-8)
})
