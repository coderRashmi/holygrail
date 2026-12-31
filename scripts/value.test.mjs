import assert from 'node:assert/strict'
import {computeValue} from '../src/domain/intelligence/value.mjs'
import {serveValue} from '../src/hosting/value.mjs'
import {valueUI} from '../src/ui/value-winner.mjs'
const x={ticker:'TEST',name:'A < B',source:'https://www.screener.in/company/TEST/',price:350,roe:20,book:80,eps:[6,7,9,10],sales:[100,120,144,170],ttm:12,payout:[20,20,20],fcf:[60,60,60],profit:[100,100,100]}
const base=computeValue(x)
const at=price=>computeValue({...x,price})
assert.equal(at(base.mid.fair).label,'GARP')
assert.equal(at(base.mid.fair*.4).label,'VALUE')
assert.equal(at(base.mid.fair*2).label,'PREMIUM')
assert(Math.abs(at(base.mid.fair).implied-base.base)<1e-8)
assert(Math.abs(at(base.mid.target).mid.irr-.26)<1e-8)
assert.equal(computeValue({...x,ttm:null}),null)
assert.equal(computeValue({...x,fcf:[-10,-20,-30]}).cashRatio,0)
assert.equal(computeValue({...x,ticker:'TVSMOTOR'}).cashRatio,.2)
const bank={...x,ticker:'ICICIBANK',price:150}
const b=computeValue(bank)
assert(b.bank&&Math.abs(computeValue({...bank,price:b.mid.fair}).implied-b.base)<1e-8)
const db={prepare(){return {bind(...args){return {all:async()=>({results:args[2]&&args[2]!=='TEST'?[]:[{ticker:'TEST',inputs:JSON.stringify(x),as_of:'2026-12-30',period_end:'2026-09-30'}]})}}}}}
const req=(path,method='GET')=>serveValue(new Request('https://unit/value/'+path,{method}),db)
assert.equal((await (await req('summary')).json()).TEST.label,base.label)
const page=await (await req('TEST')).text()
assert(page.includes('A &lt; B')&&!page.includes('NaN'))
assert.equal((await req('UNKNOWN')).status,404)
assert.equal((await req('TEST','POST')).status,405)
new Function(valueUI.split('<script>')[1].split('</script>')[0])
console.log('VALUE tests passed')
