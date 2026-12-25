// Task 3.0 — Spark Plug Data Readiness Audit (read-only)
// Audits existing Spark Plug assessments using reference data available in the codebase.
// Pilot companies (TVSMOTOR, BAJAJAUTO, EICHERMOT) use pilot-reports.js reference data.
// All other companies require production R2 access via the authenticated Worker.
import site from '../worker/index.js'
import assert from 'node:assert/strict'

const VALID = new Set(['Live','Adverse','Watch','Neutral'])
const PLUG_CODES = ['M1','M2','M3','A1','A2','A3','C1','C2','C3','H1','H2','H3','I1','I2','I3','N1','N2','N3','E1','E2','E3']

// Pilot company minimal reports — triggers pilot-model.js to load full plug data from pilot-reports.js
const PILOT = [
 {ticker:'TVSMOTOR', company:'TVS Motor', date:'2026-12-15', sector:'Consumption'},
 {ticker:'BAJAJAUTO', company:'Bajaj Auto', date:'2026-12-15', sector:'Consumption'},
 {ticker:'EICHERMOT', company:'Eicher Motors', date:'2026-12-15', sector:'Consumption'},
]

const bucket = new Map()
for (const data of PILOT) bucket.set('u/'+data.ticker+'.json', JSON.stringify(data))

const env = {
 BUCKET: {
  get: k => bucket.has(k) ? {json: async () => JSON.parse(bucket.get(k))} : null,
  list: async ({prefix}) => ({objects:[...bucket.keys()].filter(k=>k.startsWith(prefix)).map(k=>({key:k,uploaded:new Date()})),truncated:false}),
 }
}

async function auditTicker(ticker){
 const res = await site.fetch(
  new Request('https://test/spark-history?q='+ticker, {headers:{'oai-authenticated-user-id':'u'}}),
  env
 )
 if(res.status!==200) return null
 const data = await res.json()
 const rows = data.current?.rows
 if(!Array.isArray(rows)||rows.length!==21) return null
 let live=0,adverse=0,watch=0,neutral=0,notAssessed=0
 const missing=[]
 for(const row of rows){
  if(row.status==='Live') live++
  else if(row.status==='Adverse') adverse++
  else if(row.status==='Watch') watch++
  else if(row.status==='Neutral') neutral++
  else {notAssessed++;missing.push(row.code)}
 }
 const total=live+adverse+watch+neutral
 assert.equal(rows.length,21)
 return {ticker, live, adverse, watch, neutral, total, missing, status: notAssessed===0&&total===21?'COMPLETE':'INCOMPLETE'}
}

console.log('\nTask 3.0 — Spark Plug Data Readiness Audit')
console.log('Branch: feature/task-003-intelligence-engine')
console.log('Date: 2026-12-23\n')
console.log('Universe: 53 companies expected. Data accessible locally: 3 pilot companies (pilot-reports.js).')
console.log('The 50 remaining companies require production R2 access via the authenticated Worker.\n')

const PAD = {ticker:14,live:5,adv:5,watch:6,neutral:8,total:6,missing:8}
const header = ['Company'.padEnd(PAD.ticker),'Live'.padStart(PAD.live),'Adv'.padStart(PAD.adv),'Watch'.padStart(PAD.watch),'Neutral'.padStart(PAD.neutral),'Total'.padStart(PAD.total),'Missing'.padStart(PAD.missing),'Status'].join(' | ')
console.log(header)
console.log('-'.repeat(header.length))

const results=[]
for(const {ticker} of PILOT){
 const r=await auditTicker(ticker)
 if(!r){console.log(ticker.padEnd(PAD.ticker)+' | ERROR: could not load');continue}
 results.push(r)
 const missingStr=r.missing.length?r.missing.join(','):'-'
 console.log([
  r.ticker.padEnd(PAD.ticker),
  String(r.live).padStart(PAD.live),
  String(r.adverse).padStart(PAD.adv),
  String(r.watch).padStart(PAD.watch),
  String(r.neutral).padStart(PAD.neutral),
  String(r.total).padStart(PAD.total),
  String(r.missing.length).padStart(PAD.missing),
  r.status+(r.missing.length?' ('+missingStr+')':'')
 ].join(' | '))
}

console.log('-'.repeat(header.length))

// Summary
const complete=results.filter(r=>r.status==='COMPLETE').length
const incomplete=results.filter(r=>r.status==='INCOMPLETE').length
const totalAudited=results.length

console.log('\nAudit summary (pilot companies, local data only):')
console.log('  Audited:    '+totalAudited+' / 53')
console.log('  Complete:   '+complete)
console.log('  Incomplete: '+incomplete)
console.log('  Not in local storage: 50 (requires production R2 access)')

if(results.some(r=>r.status==='INCOMPLETE')){
 console.log('\nIncomplete assessments detail:')
 for(const r of results.filter(r=>r.status==='INCOMPLETE')){
  console.log('  '+r.ticker+': missing '+r.missing.join(', ')+' ('+r.missing.length+'/21 not assessed)')
 }
}

console.log('\nNotes:')
console.log('  - Missing plug codes show status "Not Assessed" per sparkSnapshot logic (not defaulted to Neutral).')
console.log('  - BAJAJAUTO is NOT in spark-completion scope; C2 and I3 have no completion path via current services.')
console.log('  - Full 53-company audit requires R2 access; production data lives in {user}/{ticker}.json.')
console.log('  - The 53-company universe list is stored in research-selection/{user}/Q2FY27.json (R2 only).\n')
