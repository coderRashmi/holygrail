// Run offline. Private input and generated D1 SQL stay outside the repository.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {gearModel,gearCompute} from '../src/domain/intelligence/fire-gears.mjs'
if(process.argv[2]==='--prepare'){
 const [file,roster,date,destination]=process.argv.slice(3)
 const dump=JSON.parse(readFileSync(file,'utf8'))
 const old=(dump[0]?.results||dump.results||dump).map(row=>JSON.parse(row.inputs))
 const winners=JSON.parse(readFileSync(roster,'utf8'))
 const records=winners.map(ticker=>{
  const row=old.find(o=>o.ticker===ticker)
  if(!row)return {ticker,annual:[],lag:1}
  const {basis,fy,annual,url,lens,name,lag,lagNote,caveat}=row
  return {ticker,basis,fy,annual,url,lens,name,lag,lagNote,caveat,needsReview:true}
 })
 writeFileSync(destination,JSON.stringify({period:date,reviewed:null,winners,records},null,2),{flag:'wx',mode:0o600})
 process.exit(0)
}
const [path,output]=process.argv.slice(2)
if(!path)throw Error('Usage: node scripts/fire-quarter.mjs private-input.json [new-output.sql]')
const {period,reviewed,winners,records}=JSON.parse(readFileSync(path,'utf8'))
assert(/^\d{4}-(03-31|06-30|09-30|12-31)$/.test(period))
assert(/^\d{4}-\d\d-\d\d$/.test(reviewed)&&reviewed>=period)
assert(winners.length>0&&new Set(winners).size===winners.length)
assert.deepEqual(records.map(x=>x.ticker).sort(),[...winners].sort())
const quote=v=>"'"+String(v).replaceAll("'","''")+"'"
const checks=[],values=records.map(record=>{
 const x={...record,period,reviewed}
 assert(!x.needsReview,'Recheck inputs for '+x.ticker)
 if(x.windowEnd)assert(x.windowEnd===period&&x.fy===Number(period.slice(0,4)))
 if(x.period&&record.period)assert.equal(record.period,period)
 assert(/^[A-Z0-9]+$/.test(x.ticker)&&['consolidated','standalone'].includes(x.basis))
 assert(['industrial','service','bank'].includes(x.lens)&&/^https:\/\//.test(x.url))
 assert(Number.isInteger(x.fy)&&x.fy<=Number(period.slice(0,4)))
 assert(Number.isInteger(x.lag)&&x.lag>=0&&x.lag<=5&&(x.lag===1||x.lagNote?.trim()))
 assert(x.annual.length>=Math.max(5,4+x.lag))
 for(const row of x.annual)assert(row.length===(x.lens==='bank'?3:10)&&row.every(v=>v===null||Number.isFinite(v)))
 for(const [arr,n] of [[x.milestones,5],[x.reverse,6]])if(arr){
  assert(arr.length===n)
  for(const v of arr)assert(v===null||(typeof v.pass==='boolean'&&v.note?.trim()&&/^https:\/\//.test(v.source)))
 }
 const {gear,total,scores,reason}=gearCompute(x)
 x.result={gear,total,scores,reason}
 checks.push([x.ticker,gear,total,...scores])
 return '('+[x.ticker,period,x.basis,gearModel,reviewed,x.url,JSON.stringify(x)].map(quote).join(',')+')'
})
console.log(JSON.stringify(checks))
if(output){
 // One atomic statement. A conflicting rerun cannot silently replace history.
 const sql='INSERT INTO fire_snapshots(ticker,period_end,basis,model,reported_on,source_url,inputs) VALUES '+values.join(',')+';'
 assert(Buffer.byteLength(sql)<99000,'Batch too large. Use bound parameters in a D1 batch.')
 writeFileSync(output,sql,{flag:'wx',mode:0o600})
}
