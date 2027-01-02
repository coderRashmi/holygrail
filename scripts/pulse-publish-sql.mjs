// Generate insert-only D1 SQL for a reviewed chart batch. No database credentials.
import {readFileSync} from 'node:fs'
import {decide,shift} from '../src/domain/technical/pulse-trial.mjs'
const {month,benchmark,observations,source}=JSON.parse(readFileSync(process.argv[2],'utf8'))
if(source!=='Dhanvantari 1.0')throw Error('Expected confirmed Dhanvantari 1.0 readings')
const current=new Date(Date.now()+19800000).toISOString().slice(0,7)
if(shift(month,0)!==month || month>=current || !Number.isFinite(benchmark) ||
 !Array.isArray(observations) || !observations.length)throw Error('Expected a completed month and benchmark return in percent')
const key='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')[Number(month.slice(-2))-1]+month.slice(0,4)
const signals=Object.create(null)
for(const {ticker,letter,green,returnPct} of observations){
 if(typeof ticker!=='string'||!/^[A-Z0-9&._-]{1,30}$/.test(ticker)||signals[ticker]||
   typeof letter!=='string'||!/^[ABCXYZ]$/.test(letter)||typeof green!=='boolean')throw Error('Check observation '+ticker)
 const group='ABC'.includes(letter)?'ABC':'XYZ'
 const compare=green&&group==='XYZ'
 if(compare&&!Number.isFinite(returnPct))throw Error('Missing monthly return '+ticker)
 const {revised,changed}=decide(green,group,compare?returnPct-benchmark:0)
 signals[ticker]={letter,green,status:revised==='Exit review'?'Exit':revised,...(compare?{returnPct,changed}:{})}
}
const body=JSON.stringify({month:key,model:source,benchmark,signals})
console.log("INSERT INTO storage_objects(key,body,etag,uploaded,size_bytes) VALUES ('pulse/owner/"+key+".json','"+body+"',lower(hex(randomblob(16))),strftime('%Y-%m-%dT%H:%M:%fZ','now'),"+Buffer.byteLength(body)+") ON CONFLICT(key) DO NOTHING;")
