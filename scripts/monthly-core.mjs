// Same owner-authenticated monthly run as the Winner Portfolio button.
import {homedir} from 'node:os'
import {join} from 'node:path'
import {mkdirSync} from 'node:fs'
import {reviewClock} from '../src/domain/technical/core-monthly.mjs'
import {winners} from './pulse-data.mjs'
const home=process.env.PULSE_HOME||join(homedir(),'.dhanvantari-pulse')
mkdirSync(home,{recursive:true,mode:0o700})
const clock=reviewClock()
if(process.argv[2]&&process.argv[2]!==clock.closed)throw Error('Expected previous completed month '+clock.closed)
await winners(home,async(page,rows)=>{
 const live=await page.evaluate(async()=> (await fetch('/core/review')).json())
 if(live.clock.cycle!==clock.cycle)throw Error('Review month differs from server')
 for(const row of rows){
  const result=await page.evaluate(async data=>{
   const r=await fetch('/core/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
   return r.ok?'confirmed':(await r.json()).message
  },{mode:'refresh',cycle:clock.cycle,ticker:row.ticker,market:row.symbol,company:row.company})
  console.log(clock.closed,row.ticker,result)
  if(result!=='confirmed')process.exitCode=2
 }
})
