import {mkdirSync,writeFileSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {evaluate,returns,shift} from '../src/domain/technical/pulse-trial.mjs'
import {marketSymbol,prices,read,winners} from './pulse-data.mjs'

const offline=process.env.PULSE_DATA
if(!offline)throw Error('Legacy replay requires offline input. Run npm run pulse for Dhanvantari 1.0.')
const home=process.env.PULSE_HOME || join(homedir(),offline?'.dhanvantari-replay':'.dhanvantari-pulse')
mkdirSync(home,{recursive:true,mode:0o700})
const path=name=>join(home,name+'.json')
const save=(name,data,flag='w')=>writeFileSync(path(name),JSON.stringify(data,null,2)+'\n',{flag,mode:0o600})
const current=new Date(Date.now()+19800000).toISOString().slice(0,7)
const month=process.argv[2] || shift(current,-1)
if (month>=current || (!offline && month!==shift(current,-1))) throw Error('Use completed months and historical rosters for replay')
const prior=[1,2,3].map(n=>{
  const key=shift(month,-n)
  return read(path(key),null) || read(path(key+'-partial'),null)
}).filter(Boolean)
const frozen=read(path(month),null)
const partial=read(path(month+'-partial'),null)
const roster=frozen?.rows || partial?.rows || (offline ? read(join(offline,month+'.json'),[]) : await winners(home))
if(!roster.length || roster.some(r=>!r.ticker||!r.symbol) ||
   new Set(roster.map(r=>r.symbol)).size!==roster.length) throw Error('Empty, unmapped or duplicate Winner roster')
const letters=read(join(offline||home,'letters.json'),{})[month]||{}
const index=await prices('^NSEI',offline)
if(!index[month] || !index[shift(month,-1)] || !index[shift(month,-12)]) throw Error('Missing Nifty 50 history')
const history=new Map()
for(const symbol of new Set([...(frozen?[]:roster),...prior.flatMap(p=>p.rows.filter(r=>r.changed))].map(r=>r.symbol))){
  try { history.set(symbol,await prices(marketSymbol(symbol),offline)) }
  catch(e) { console.error(symbol,e.message) }
}
const rows=frozen?.rows || roster.map(({ticker,symbol})=>{
  const previous=partial?.rows.find(r=>r.symbol===symbol)
  if(previous && !previous.error && (previous.letter || !letters[symbol])) return previous
  try {
    return {ticker,symbol,...evaluate(history.get(symbol)||{},index,month,letters[symbol])}
  } catch(e) { return {ticker,symbol,error:e.message} }
})
const outcomes=[]
for(const cohort of prior){
  for(const r of cohort.rows.filter(r=>r.changed)){
    const item={from:cohort.month,to:month,symbol:r.symbol,source:r.source}
    try {
      outcomes.push({...item,...returns(history.get(r.symbol)||{},index,cohort.month,month)})
    } catch(e) { outcomes.push({...item,error:e.message}) }
  }
}
const report=frozen || {month,created:partial?.created||new Date().toISOString(),benchmark:'^NSEI',rows}
const missing=rows.filter(r=>r.error).length
if(!frozen) save(month+(missing?'-partial':''),report,missing?'w':'wx')
save(month+'-outcomes',outcomes)
console.table(rows.map(r=>({ticker:r.ticker,reading:r.letter||r.group,source:r.source,
  RS:r.green===undefined?'':r.green?'Green':'Red',spreadPP:r.one?.spread.toFixed(3),
  old:r.baseline,trial:r.revised||r.error,changed:r.changed})))
console.log(month,rows.length,'Winners,',rows.filter(r=>r.changed).length,'changed,',missing,'missing.',home)
if(outcomes.length) console.table(outcomes)
if(missing || outcomes.some(r=>r.error)) process.exitCode=2
