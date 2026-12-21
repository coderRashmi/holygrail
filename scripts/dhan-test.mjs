import fs from 'node:fs'
import assert from 'node:assert/strict'
import site from '../worker/index.js'
const script=(await (await site.fetch(new Request('https://test/'),{})).text()).split('<script>')[1].split('</script>')[0]
const nodes={},document={getElementById:id=>nodes[id]??={setAttribute(){}}}
import {november} from '../src/domain/technical/monthly.mjs'
assert.equal(november(Array.from({length:20},(_,i)=>30-i)).status,'Exit')
assert.equal(november([1,2,3]).status,'Pending')
const run=new Function('document','location','window','fetch',script+';return rows=>{savedRows=rows;loaded=true;tranches={};showRanks();return dhanRows(rows)}')(document,{hash:'#dhanwantari',search:''},{addEventListener(){}},undefined)
// Use synthetic reviewed assessments; the tracked monthly prices stay unchanged.
const fixture=Object.keys(JSON.parse(fs.readFileSync(new URL('../research/nov26.json',import.meta.url)))).map((ticker,i)=>({complete:true,ticker,company:ticker,sector:i%5,key:ticker,bucket:'Group '+(i%11),weekly:{stage:'S2',weeks:ticker==='CRAFTSMAN'?20:8,checked:'2026-12-20'},score:[7,8],businessRank:500-i,quarterCap:['Large','Mid','Small'][i%3],spark:{key:ticker,counts:[5,1,10],neutral:5}}))
const rows=run(process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2])):fixture)
console.log(rows.length,rows.filter(r=>r.priority).length,rows.filter(r=>r.signal.status!=='Add').map(r=>r.ticker),nodes.cards.innerHTML.slice(0,260))
assert.equal(rows.filter(r=>r.signal.status==='Add').length,30)
assert.equal(rows.find(r=>r.ticker==='CRAFTSMAN').priority,false)
assert.equal(rows.find(r=>r.ticker==='NSE').signal.status,'Pending')
assert.equal(nodes.cards.innerHTML.match(/Completed tranches/g).length,33)
assert.equal((await site.fetch(new Request('https://test/tranches'),{})).status,401)
const headers={'oai-authenticated-user-id':'tester','origin':'https://test','x-tti':'tranches'}
let obj
const env={BUCKET:{put:async(key,v,meta)=>obj={key,...meta},list:async()=>({objects:[obj]})}}
const post=count=>site.fetch(new Request('https://test/tranches',{method:'POST',headers,body:JSON.stringify({ticker:'CRAFTSMAN',count})}),env)
assert.equal((await post('6')).status,400)
assert.equal((await post('2')).status,200)
assert.equal((await (await site.fetch(new Request('https://test/tranches',{headers}),env)).json()).CRAFTSMAN,'2')
