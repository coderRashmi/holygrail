// Parse D1 query output and produce Spark Plug completeness table
import fs from 'node:fs'

const PLUGS = ['M1','M2','M3','A1','A2','A3','C1','C2','C3','H1','H2','H3','I1','I2','I3','N1','N2','N3','E1','E2','E3']
const VALID = new Set(['Live','Adverse','Watch','Neutral'])
function verdict(s){return ['Both','Upcoming','Emerging'].includes(s)?'Watch':['Inactive','Expired','Unverified'].includes(s)?'Neutral':s}
const norm=s=>String(s).toUpperCase().replace(/[^A-Z0-9]/g,'')

function parseD1File(path){
 const raw=fs.readFileSync(path)
 const text=raw[0]===0xFF&&raw[1]===0xFE?raw.toString('utf16le'):raw.toString('utf8')
 const lines=text.split('\n')
 let startLine=-1
 for(let i=0;i<lines.length;i++){if(lines[i].trim()==='['){startLine=i;break;}}
 if(startLine===-1)throw new Error('No JSON array found in '+path)
 return JSON.parse(lines.slice(startLine).join('\n'))
}

// Load 53-company universe from selection
const selParsed=parseD1File('C:/Users/vaibh/AppData/Local/Temp/d1-selection.json')
const selBody=JSON.parse(selParsed[0].results[0].body)
const universe=new Set(selBody.universe)
console.log(`Research universe: ${universe.size} companies`)
console.log(`Super 20: ${selBody.super20?.length||0} | Ranked: ${selBody.ranked?.length||0} | Winners: ${selBody.winners?.length||0}\n`)

// Load all company records
const dataParsed=parseD1File('C:/Users/vaibh/AppData/Local/Temp/d1-company-data.json')
const allRows=dataParsed[0].results
console.log(`Total D1 rows (including aliases): ${allRows.length}`)

// Build ticker → best record map (prefer canonical key matching the universe)
const recordMap=new Map()
for(const row of allRows){
 let v
 try{v=JSON.parse(row.body)}catch{continue}
 const keyTicker=norm(row.key.replace('owner/','').replace('.json',''))
 const bodyTicker=norm(v.ticker||v.research?.ticker||v.company||'')
 // Use the ticker that matches the universe
 const canonical=universe.has(keyTicker)?keyTicker:universe.has(bodyTicker)?bodyTicker:keyTicker
 if(universe.has(canonical)&&!recordMap.has(canonical)){
  recordMap.set(canonical,{v,keyTicker,bodyTicker})
 }
}

const header=['Company'.padEnd(14),'Live'.padStart(5),'Adv'.padStart(5),'Watch'.padStart(6),'Neutral'.padStart(8),'Total'.padStart(6),'Missing'.padStart(8),'Status'].join(' | ')
console.log('\nTask 3.0 — Spark Plug Data Readiness Audit (D1 Staging — live data)')
console.log('='.repeat(header.length))
console.log(header)
console.log('-'.repeat(header.length))

let nComplete=0,nIncomplete=0,nMissing=0
const sortedUniverse=[...universe].sort()
for(const ticker of sortedUniverse){
 const rec=recordMap.get(ticker)
 if(!rec){
  nMissing++
  console.log([ticker.slice(0,14).padEnd(14),'    -','    -','     -','       -','     -','       -','NO RECORD IN D1'].join(' | '))
  continue
 }
 const {v}=rec
 // Determine plug source: TTI-V1 uses v.plugs directly; sparkSupplement merges over base; actionReview fallback
 const basePlug = v.format==='TTI-V1'?v.plugs:v.plugs||{}
 const suppPlug = v.sparkSupplement?.plugs||{}
 const actionPlug = v.actionReview?.plugs||{}
 const plugSource = {...actionPlug,...basePlug,...suppPlug}

 let live=0,adverse=0,watch=0,neutral=0,notAssessed=0
 const missing=[]
 for(const code of PLUGS){
  const item=plugSource[code]
  if(!item){notAssessed++;missing.push(code);continue}
  const status=verdict(item[0])
  if(!VALID.has(status)){notAssessed++;missing.push(code+'('+item[0]+')');continue}
  if(status==='Live')live++
  else if(status==='Adverse')adverse++
  else if(status==='Watch')watch++
  else neutral++
 }
 const total=live+adverse+watch+neutral
 const complete=notAssessed===0&&total===21
 if(complete)nComplete++;else nIncomplete++
 console.log([
  ticker.slice(0,14).padEnd(14),
  String(live).padStart(5),
  String(adverse).padStart(5),
  String(watch).padStart(6),
  String(neutral).padStart(8),
  String(total).padStart(6),
  String(notAssessed).padStart(8),
  complete?'COMPLETE':'INCOMPLETE'+(missing.length?' ('+missing.join(',')+')':'')
 ].join(' | '))
}

console.log('='.repeat(header.length))
console.log(`\nUniverse: ${universe.size}  |  Complete: ${nComplete}  |  Incomplete: ${nIncomplete}  |  No D1 record: ${nMissing}`)
console.log(`Total assessed plugs: ${(nComplete)*21 + [...sortedUniverse].reduce((sum,t)=>{const r=recordMap.get(t);if(!r)return sum;const {v}=r;const bp=v.format==='TTI-V1'?v.plugs:v.plugs||{};const sp=v.sparkSupplement?.plugs||{};const ap=v.actionReview?.plugs||{};const ps={...ap,...bp,...sp};return sum+PLUGS.filter(c=>ps[c]&&VALID.has(verdict(ps[c][0]))).length},0)} / ${universe.size*21} expected`)
