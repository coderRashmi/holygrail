// Read private inputs from outside the repository. Output one atomic snapshot.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {computeValue,valueVersion} from '../src/domain/intelligence/value.mjs'
const {records,period,asOf}=JSON.parse(readFileSync(process.argv[2],'utf8'))
const date=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&new Date(s).toISOString().slice(0,10)===s
assert(date(asOf)&&date(period)&&asOf>=period&&/(03-31|06-30|09-30|12-31)$/.test(period))
assert(records.length>0 && new Set(records.map(x=>x.ticker)).size===records.length)
const literal=s=>"'"+s.replaceAll("'","''")+"'"
const values=records.map(x=>{
 const result=computeValue(x)
 assert(result&&result.scenarios.every(s=>Number.isFinite(s.irr)&&s.fair>0),x.ticker)
 if(x.bridge)assert(Math.abs(x.bridge[0]-x.bridge[1]+x.bridge[2]-x.ttm)<.001)
 return '('+[x.ticker,asOf,period,valueVersion,JSON.stringify(x)].map(literal).join(',')+')'
})
const sql='INSERT INTO value_snapshots (ticker,as_of,period_end,model,inputs) VALUES '+values.join(',')+';'
assert(Buffer.byteLength(sql)<99000)
console.log(sql)
