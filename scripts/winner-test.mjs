import fs from 'node:fs'
import assert from 'node:assert/strict'
import site from '../worker/index.js'
const script=(await (await site.fetch(new Request('https://test/'),{})).text()).split('<script>')[1].split('</script>')[0]
const nodes={},document={getElementById:id=>nodes[id]??={setAttribute(){}}}
const run=new Function('document','location','window','fetch',script+';return rows=>{savedRows=rows;loaded=true;showRanks();return winnerSelection(rows)}')(document,{hash:'#winner',search:''},{addEventListener(){}},undefined)
const rows=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2])):Array.from({length:33},(_,i)=>({complete:true,ticker:'T'+i,company:'Name '+i,sector:i%5,key:'T'+i,bucket:'Group '+(i%11),weekly:{stage:'S2'},score:[7,8],businessRank:500-i,quarterCap:['Large','Mid','Small'][i%3],spark:{key:'T'+i,counts:[5,1,10],neutral:5}}))
const {winners,reserves}=run(rows)
assert.equal(winners.length,14)
assert.equal(reserves.length,19)
assert.equal(new Set([...winners,...reserves].map(r=>r.ticker)).size,33)
for(let i=0;i<5;i++){
 const sector=winners.filter(x=>x.sector===i)
 assert(sector.length>=1&&sector.length<=4)
 for(const r of sector)assert(sector.filter(x=>x.bucket===r.bucket).length<=2)
}
for(const c of ['Mid','Small'])assert(winners.filter(x=>x.cap===c).length>=3)
assert.equal(nodes.cards.innerHTML.match(/class="winScore"/g).length,33)
nodes.capFilter.value='Small'
assert.deepEqual(run(rows).winners,winners)
assert.equal(run(rows.filter(x=>x.sector!==2)).winners.length,0)
console.log('PASS',winners.map(x=>x.ticker),reserves.slice(0,3).map(x=>x.ticker))
