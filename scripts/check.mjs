import {exampleAction} from './action-fixture.mjs'
import site from '../worker/index.js'
import assert from 'node:assert/strict'
let map=new Map(),env={BUCKET:{put:(k,v)=>map.set(k,v),get:k=>map.has(k)?Response.json(JSON.parse(map.get(k))):null}}
async function call(method,name,report){
let req=new Request('https://test/mcp',{method:'POST',headers:{'oai-authenticated-user-id':'u'},body:JSON.stringify({id:4,method,params:{name,arguments:{company:'TVSMOTOR',report:JSON.stringify(report)}}})})
return (await (await site.fetch(req,env)).json()).result}
assert.deepEqual((await call('tools/list')).tools.map(t=>t.name),['sector_rankings','assessment_guide','save_assessment','get_machine_dimension','update_machine_dimension'])
const guide=(await call('tools/call','assessment_guide')).content[0].text
const schema=JSON.parse(guide.split('\n').at(-1).split(' After research call')[0])
const page=await (await site.fetch(new Request('https://test/'),env)).text()
assert.equal(schema.vTemplate.format,'TTI-V1')
assert(!/RISE|FREEDOM|Igniters/.test(guide))
const base=new Function(page.split('<script>')[1].split('const fmt=')[0]+';return {...empty(),quality:Array(7).fill(null),current:Array(4).fill(null),signals:machineMap.map(x=>[x[2]])}')()
const nodes={},doc={getElementById:id=>nodes[id]??={setAttribute(){}}}
const {prepare,calc,display,choose}=new Function('document','location','window','localStorage',page.split('<script>')[1].split('</script>')[0]+';return {prepare,calc,display,choose}')(doc,{search:''},{addEventListener(){}},{getItem(){}})
const run=v=>calc(prepare(v,v.company))
let tvs={company:'TVS Motor',sector:'Consumption',signals:['F2','R1','EM3','EX2','O2','M2'].map(c=>[c,'Emerging',c==='EM3'?'F2':c,'fixture'])}
const old=10/9+20/12+20/12+15/12+10/12
assert.equal(old.toFixed(2),'6.53')
assert.equal(run(tvs).quality.value,null);assert.equal(run(tvs).net,5);assert.equal(run(tvs).rated,6);assert.equal(run(tvs).live,0)
tvs.quality=base.quality.map(()=>[4,'test']);assert.equal(run(tvs).quality.value,80)
tvs.current=[[9,8,null,null]];tvs.proof=['test']
assert.equal(run(tvs).now.value.toFixed(2),'8.58');assert.equal(run(tvs).now.parts[0].coverage,60)
assert.equal(run(tvs).next.value,null)
assert((await call('tools/call','save_assessment',tvs)).isError)
map.set('u/TVSMOTOR.json',JSON.stringify({...tvs,remote:true}))
let r=await (await site.fetch(new Request('https://test/lookup?q=TVSMOTOR',{headers:{'oai-authenticated-user-id':'u'}}),env)).json()
assert(r.remote);assert.equal(run(r).quality.value,80)
const full={...base,company:'Polycab',sector:'Industrials',date:'2026-12-15',quality:tvs.quality,notes:'test',research:{ticker:'POLYCAB',quoteDate:'2026-12-14',cap:2000,issuer:'https://issuer.test/ir',screener:'https://www.screener.in/company/POLYCAB/',complete:true,returns:'test',years:[['2026','https://issuer.test/annual','coverage','returns','test']]},current:base.current.map(()=>[8,8,8,8]),proof:['a','b','c','d'],checks:['Clear','Pass','Pass','Pass','Pass'],valuation:{price:100,date:'2026-12-14',targets:[200,300,400],basis:['a','b','c']},signals:base.signals.map(([c])=>[c,'Live',c,'test'])}
assert.equal(run(full).verdict,'Entry candidate')
let nse={...full,company:'NSE',sector:'Exchanges',valuation:{...full.valuation,targets:[150,200,400]}}
assert.equal(run(nse).verdict,'Watchlist');assert.equal(run(nse).hurdle,'Bull clears 24%')
let aegis={...full,company:'Aegis Logistics',forward:[[10,null,null,null]]}
assert.equal(run(aegis).next.value,10)
let kd={...full,company:'Krishna Defence',quality:[[5,'test']],signals:[]}
assert.equal(run(kd).quality.value,100);assert.equal(run(kd).quality.coverage,10);assert.equal(run(kd).verdict,'Watchlist')
let sml={...full,company:'SML Isuzu',signals:[['O4','Severely adverse','cost','test']],checks:['Block']}
assert.equal(run(sml).verdict,'Avoid');assert.equal(run(sml).net,-3)
for(let v of [r,full,nse,aegis,kd,sml]){display(v);for(let i=0;i<3;i++){choose(i);assert(nodes.panel.innerHTML.length>120);assert(!nodes.panel.innerHTML.includes('NaN'))}}
console.log('PASS: six hypothetical model fixtures, incomplete save and read, 18 tile renders, independent ratings, RISE coverage, bull-only hurdle, risk override')
const {summary,ranking}=new Function(page.split('<script>')[1].split('const fmt=')[0]+';return {summary,ranking}')()
const samples=['TVS Motor','Hero MotoCorp','Ather Energy','Bajaj Auto','Eicher Motors','Polycab','Cipla','Infosys','Bank'].map((company,i)=>({...full,company,sector:['Consumption','Consumption','Consumption','Consumption','Consumption','Industrials','Healthcare & chemicals','IT & technology','Banks'][i],research:{...full.research,ticker:company},current:base.current.map(()=>[9-i,9-i,9-i,9-i])}))
let list=samples.map(v=>summary(v))
assert.deepEqual(ranking(list,0,0,'four').map(r=>r.rank),[1,2,3,4])
assert.equal(ranking(list,0,0,true).length,5)
for(let i=1;i<5;i++)assert.equal(ranking(list,i).length,1)
assert.equal(ranking([...list,list[0]],0).length,5)
assert.equal(ranking(list,0,1)[4].rank,1)
assert.equal(ranking([...list,{...list[0],stamp:5,score:[null,90,9,4]}],0).at(-1).rank,null)
map.clear()
for(const v of samples)map.set('u/'+v.company+'.json',JSON.stringify(v))
map.set('u/TVS.json',JSON.stringify(samples[0]))
map.set('other/PRIVATE.json',JSON.stringify({...samples[0],company:'EXCLUDE'}))
env.BUCKET.list=async({prefix})=>({objects:[...map.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key,uploaded:new Date()}))})
const index=await (await site.fetch(new Request('https://test/rankings',{headers:{'oai-authenticated-user-id':'u'}}),env)).json()
assert.equal(index.rows.length,9)
assert.equal((await site.fetch(new Request('https://test/rankings'),env)).status,401)
assert.equal(JSON.parse((await call('tools/call','sector_rankings')).content[0].text).groups[0].companies.length,5)
console.log('PASS: 5 sectors, 4 vs 5 bikes, aliases, ties, missing scores and isolated storage')
const different=summary({...samples[0],sector:'Industrials',current:[9,8,6,4]})
assert.equal(different.common[0],7)
assert.notEqual(different.score[0],different.common[0])
let fakeLocation={search:'',hash:'#consumption/four'}
const browser=new Function('document','location','window','localStorage','fetch',page.split('<script>')[1].split('</script>')[0]+';return {getRanks,showRanks}')
const check=browser(doc,fakeLocation,{addEventListener(){}},{getItem(){}},async()=>Response.json(index))

await check.getRanks()
assert.equal(nodes.cards.innerHTML.match(/<tr class="tone/g).length,4)
assert.equal(nodes.sectorTabs.innerHTML.match(/<a /g).length,5)
for(const sector of ['industrials','technology','healthcare','financials']){fakeLocation.hash='#'+sector;check.showRanks();assert.equal(nodes.cards.innerHTML.match(/<tr class="tone/g).length,1)}
console.log('PASS: five sector pages and company rows')
const set=async (action,keys,label,id=0)=>site.fetch(new Request('https://test/buckets',{method:'POST',headers:{'x-tti':'buckets','oai-authenticated-user-id':'u'},body:JSON.stringify({action,keys,label,id})}),env)
const get=async()=> (await site.fetch(new Request('https://test/rankings',{headers:{'oai-authenticated-user-id':'u'}}),env)).json()
assert.equal(summary({company:'Titan Company Ltd',sector:'Consumption'}).bucket,'Jewellery')
assert.equal(summary({company:'Hindustan Unilever Ltd',sector:'Consumption'}).bucket,'FMCG')
assert.equal((await set('create',[],'Test group')).status,200)
assert.equal((await get()).prefs.custom[0].label,'Test group')
await set('set',['TVSMOTOR'],'Test group')
const reassigned=(await get()).rows.find(r=>r.company==='TVS Motor')
assert.equal(reassigned.bucket,'Test group')
assert.deepEqual(reassigned.score,index.rows.find(r=>r.company==='TVS Motor').score)
await set('reset',['TVSMOTOR'],'')
assert.equal((await get()).rows.find(r=>r.company==='TVS Motor').bucket,'Auto · Two-wheelers')
fakeLocation.hash='#consumption';check.showRanks()
assert(nodes.cards.innerHTML.includes('Two-wheelers')&&!nodes.cards.innerHTML.includes('No reviews yet'))
console.log('PASS: automatic categories, hidden empty buckets, persistent assignment and reset without rescoring')
const quarterRequest=async(name,company,report)=>{let req=new Request('https://test/mcp',{method:'POST',headers:{'oai-authenticated-user-id':'u'},body:JSON.stringify({id:5,method:'tools/call',params:{name,arguments:{company,report:JSON.stringify(report)}}})});return (await (await site.fetch(req,env)).json()).result}
assert((await quarterRequest('save_assessment','TEST',{operation:'quarterly'})).isError)
const {chartURL,chartSymbol,compact}=new Function('document','location','window','localStorage',page.split('<script>')[1].split('</script>')[0]+';return {chartURL,chartSymbol,compact}')(doc,{search:''},{addEventListener(){}},{getItem(){}})
for(const [r,want] of [
 [{ticker:'NSE'},'BSE:NSE'],[{symbol:'BSC.NSE'},'BSE:NSE'],[{symbol:'BSE.NSE'},'BSE:NSE'],[{ticker:'NSE',symbol:'NSE:NSE'},'BSE:NSE'],
 [{symbol:'BAJAJ-AUTO'},'NSE:BAJAJ_AUTO'],[{ticker:'BAJAJAUTO'},'NSE:BAJAJ_AUTO'],[{ticker:'MM'},'NSE:M&M'],[{symbol:'GVT&D'},'NSE:GVT&D'],[{symbol:'BSE'},'NSE:BSE'],[{exchange:'BSE',ticker:'ELANTAS'},'BSE:ELANTAS'],[{ticker:'500123'},'BSE:ELANTAS'],[{ticker:'BSE:ELANTAS'},'BSE:ELANTAS'],[{symbol:'TVSMOTOR'},'NSE:TVSMOTOR'],[{symbol:'EICHERMOT'},'NSE:EICHERMOT']
]){
 assert.equal(new URL(chartURL(r)).searchParams.get('symbol'),want)
}
let html=compact([{key:'BAJAJAUTO',company:'Bajaj Auto',ticker:'BAJAJAUTO',rank:1,score:[6.5,7.8,null,10]},{key:'ELANTAS',company:'ELANTAS',symbol:'ELANTAS',bseOnly:true,pending:true}],0)
for(const term of ['NSE%3ABAJAJ_AUTO','BSE%3AELANTAS','Technical Analysis','MACHINE /10','Four Cylinders /10','Live Spark Plugs'])assert(html.includes(term))
assert(!/Forward|Evidence|100%/.test(html))
assert(!/How the points add up|How the score works|Investment checks and risks|annual reports linked/.test(page))
assert(page.includes('Not SEBI registered'))
console.log('PASS: TradingView symbols, ranking columns, panel removals and disclaimer')
const models=new Function(page.split('<script>')[1].split('const fmt=')[0]+';return businessModel')()
const fixtures=['TVSMOTOR','BAJAJAUTO','EICHERMOT'].map(company=>{
 const {groups,total}=models(company)
 assert.deepEqual(groups.map(g=>g.max),[145,220,205,40])
 assert.equal(groups.flatMap(g=>g.items).length,23)
 return {company,ticker:company,name:company,key:company,date:'2026-12-15',sector:0,score:[7,8,null,5],businessRank:total}
})
const ordered=ranking(fixtures,0,4)
console.log(ordered.map(r=>[r.company,r.rank,r.score[4]]))
assert(ordered.every((r,i)=>r.rank===i+1&&(!i||r.score[4]<ordered[i-1].score[4])))
assert.equal(compact(ordered,4).match(/view=business/g).length,3)
const ties=ranking(fixtures.map((r,i)=>({...r,businessRank:i===2?null:500,score:[7,8,null,i]})),0,4)
assert.deepEqual(ties.map(r=>r.rank),[1,2,null])
assert.equal(ties[0].company,'BAJAJAUTO')
assert(!/dhruva|druva|Research in ChatGPT|Open dashboard|Recent reviews|Check results/i.test(page))
const pilotData=['TVSMOTOR','BAJAJ-AUTO','EICHERMOT'].map((ticker,i)=>({...samples[[0,3,4][i]],remote:true,research:{...full.research,ticker}}))
const boot=async(search='',hash='')=>{
 const el={},mockDoc={getElementById(id){
  assert(page.includes('id='+id+'>')||page.includes('id='+id+' '),id)
  return el[id]??={setAttribute(){}}
 }}
 const run=new Function('document','location','window','fetch',page.split('<script>')[1].split('</script>')[0])
 run(mockDoc,{search,hash},{addEventListener(){}},async url=>Response.json(url.startsWith('/lookup')?pilotData.find(v=>v.research.ticker.replace('-','')===url.split('=')[1]):{rows:pilotData.map(v=>summary(v)),skipped:0}))
 await new Promise(resolve=>setTimeout(resolve,10))
 return el
}
const home=await boot()
assert.equal(home.rankingPage.hidden,false)
assert(home.sectorTabs.innerHTML.includes('3 companies'))
assert(!home.cards.innerHTML.includes(' open>'))
assert(home.cards.innerHTML.indexOf('495')<home.cards.innerHTML.indexOf('485'))
for(const v of pilotData){
 home.lookup.value=v.research.ticker
 home.lookup.oninput()
 const path=home.cards.innerHTML.match(/href="([^"]+)"/)[1].replaceAll('&amp;','&')
 const detail=await boot(path)
 assert.equal(detail.message.textContent,'')
 assert(detail.heading.innerHTML.includes(v.company))
 assert(detail.tiles.innerHTML.includes('Business Rank'))
 const expanded=await boot('',detail.back.href.slice(2))
 assert(expanded.cards.innerHTML.includes(' open>'))
 const rankDetail=await boot(path+'&view=business')
 assert.equal(rankDetail.panel.innerHTML.match(/class="criterion"/g).length,23)
}
console.log('PASS: home, search, three company pages, return to open bucket and all 69 criteria')
for(const [symbol,stage,weeks] of [['TVSMOTOR','S2',10],['EICHERMOT','S2',5],['BAJAJAUTO','S1',1]]){
 const detail=await boot('?company='+symbol)
 const html=detail.heading.innerHTML+detail.tiles.innerHTML
 for(const label of [stage,weeks+(weeks===1?' week':' weeks')+' in stage','Large Cap','Uptrend','16 December 2026','View Chart'])assert(html.includes(label),label)
 const row=compact([{ticker:symbol,date:'2026-12-15',key:symbol,company:symbol,score:[1,1,null,1]}],4)
 for(const label of ['Market cap','Stage','Weeks in stage','>'+stage+'<','>'+weeks+'<','16 December 2026'])assert(row.includes(label),label)
}
console.log('PASS: dated weekly stage snapshots and market cap in both views')
const {sortRows,selectTwenty,rollingTwenty}=new Function('document','location','window','localStorage',page.split('<script>')[1].split('</script>')[0]+';return {sortRows,selectTwenty,rollingTwenty}')(doc,{search:''},{addEventListener(){}},{getItem(){}})
const fifty=Array.from({length:50},(_,i)=>({company:'Firm'+i,score:[i%7,i%11,null,i%9],businessRank:600-i,sector:i%5,quarterCap:i<24?'Large':i<37?'Mid':'Small',weekly:{stage:i===0?'S1':'S2'}}))
for(let id=0;id<5;id++)for(const by of [0,1,3,4]){
 const group=fifty.filter(r=>r.sector===id)
 for(const asc of [true,false]){
 const sorted=sortRows(group,by,asc)
 assert(sorted.every((r,i)=>!i||(r.score[by]-sorted[i-1].score[by])*(asc?1:-1)>=0))
 }
}
const picks=selectTwenty(fifty)
assert.equal(picks.length,20)
assert(!picks.some(r=>r.weekly.stage!=='S2'))
assert.deepEqual(picks.map(r=>r.businessRank).sort((a,b)=>b-a),[...fifty.slice(1,11),...fifty.slice(24,29),...fifty.slice(37,42)].map(r=>r.businessRank))
assert.equal(selectTwenty(fifty.slice(0,41)).length,0)
assert.equal(selectTwenty(fifty.filter(r=>r.sector<3)).length,0)
const four=selectTwenty(fifty.filter(r=>r.sector<4))
assert.equal(four.length,20)
for(let i=0;i<4;i++)assert(four.filter(r=>r.sector===i).length>=3)
const preview=await boot('','#super20')
assert.equal(preview.pageTitle.textContent,'Super 20 · 2 / 20')
assert(preview.cards.innerHTML.includes('TVS Motor')&&preview.cards.innerHTML.includes('Eicher Motors')&&!preview.cards.innerHTML.includes('Bajaj Auto'))
for(const name of ['Stage','Weeks in stage'])assert(preview.cards.innerHTML.includes('Sort by '+name))
home.lookup.value='';home.lookup.oninput()
assert(home.cards.innerHTML.indexOf('Technical Analysis')<home.cards.innerHTML.indexOf('<details'))
console.log('PASS: all five sectors, four sort metrics, both directions, S2 selection, optimal scores and infeasible quotas')
const live=fifty.map((r,i)=>({...r,weekly:{stage:'S2',weeks:i+1,checked:'16 Dec 2026'}}))
const testSet=['S4','S1','S2','S3',null].map((stage,i)=>({...live[i],weekly:stage?{stage,weeks:[2,12,4,10][i]}:null}))
for(const asc of [true,false]){
 assert.deepEqual(sortRows(testSet,5,asc).map(r=>r.weekly?.stage),[...(asc?['S1','S2','S3','S4']:['S4','S3','S2','S1']),undefined])
 assert.deepEqual(sortRows(testSet,6,asc).map(r=>r.weekly?.weeks),[...(asc?[2,4,10,12]:[12,10,4,2]),undefined])
}
assert.equal(rollingTwenty(live.slice(0,12)).rows.length,12)
assert.equal(rollingTwenty([{...live[0],score:[1,null,0,1]}]).rows.length,0)
const improved={...live[49],businessRank:610}
for(const size of [20,49]){
 const result=rollingTwenty([...live.slice(0,size),improved])
 assert.equal(result.rows.length,20)
 assert.equal(result.rows[0].company,improved.company)
 assert.equal(result.provisional,size===20)
}
assert(!rollingTwenty([{...live[0],weekly:{...live[0].weekly,stage:'S3'}},live[1]]).rows.some(r=>r.company===live[0].company))
console.log('PASS: rolling Super 20, replacement, incomplete records, stage exits and numeric sorting')
const draft={...schema.vTemplate,company:'Example Manufacturing',ticker:'EXAMPLE',date:'2026-12-16',scope:'Consolidated',bucket:'Auto components',sector:'Industrials',quarterCap:'Small',weekly:{stage:'S2',weeks:35,trend:'Uptrend',checked:'2026-12-16'},sources:Object.fromEntries(Object.keys(schema.vTemplate.sources).map(k=>[k,[k,'https://example.org/'+k]]))}
const points='Sales grew 30%.|Earnings rose 15%.|Volume rose 5%.'
draft.machine=draft.machine.map((_,i)=>[4,i===1?exampleAction(4):points,'d'])
draft.cylinders=draft.cylinders.map(()=>[4,3,points,points,'q'])
draft.debtReview={basis:'gross',start:100,end:80,outlook:3}
for(const code of Object.keys(draft.plugs))draft.plugs[code]=['Neutral',points,'c']
draft.plugs.M1=['Live',points,'c']
draft.business=draft.business.map((_,i)=>[i===18?2:1,'Evidence from the company'])
for(const bad of [{signals:[]},{business:[]},{plugs:{D1:null}},{ticker:'TVSMOTOR'},{ticker:'EICHERMOT'},{ticker:'BAJAJAUTO'}]){
 const v={...draft,...bad}
 assert((await quarterRequest('save_assessment',v.ticker,v)).isError)
}
const actual=process.argv[2]?JSON.parse((await import('node:fs')).readFileSync(process.argv[2])):draft
for(const status of ['Inactive','Upcoming','Expired','Unverified'])assert((await quarterRequest('save_assessment',draft.ticker,{...draft,plugs:{...draft.plugs,M1:[status,points,'c']}})).isError)
const result=await quarterRequest('save_assessment',actual.ticker,actual)
assert(!result.isError,result.content[0].text)
console.log(result.content[0].text)
const savedV1=await (await site.fetch(new Request('https://test/lookup?q='+actual.ticker,{headers:{'oai-authenticated-user-id':'u'}}),env)).json()
assert.equal(savedV1.format,'TTI-V1')
const row=(await get()).rows.find(r=>r.ticker===actual.ticker)
assert.equal(row.businessRank,JSON.parse(result.content[0].text).total)
assert.equal(rollingTwenty([row]).rows.length,1)
display(savedV1)
for(const i of [0,1,3]){
 choose(i)
 assert(!/undefined|NaN|FREEDOM|RISE/.test(nodes.panel.innerHTML))
 assert.equal(i===3?nodes.panel.innerHTML.match(/class="criterion"/g).length:nodes.panel.innerHTML.match(/<article/g).length,[7,4,null,23][i])
}
const testNodes={},testDoc={getElementById:id=>testNodes[id]??={focus(){},scrollIntoView(){}}}
const ui=new Function('document','location','window',page.split('<script>')[1].split('</script>')[0]+';return {display,openPlug}')(testDoc,{search:''},{addEventListener(){}})
ui.display(savedV1)
for(let i=0;i<3;i++){ui.openPlug(i);assert.equal((testNodes.panel.innerHTML.match(/<article/g)||[]).length,row.counts[i])}
console.log('PASS: validated V1 save, rankings, lookup, seven dimensions, four trigger pairs, plugs and 23 parameters')
const sameDay=compact([fixtures[0],{...fixtures[1],weekly:{checked:'2026-12-16',stage:'S2',weeks:5}}],4)
assert(sameDay.includes('(16 December 2026)')&&!sameDay.includes('dates below'))
assert(testNodes.tiles.innerHTML.includes('16 December 2026'))
console.log('PASS: same calendar day across ISO and abbreviated snapshots')
assert.equal(row.sector,0)
assert.equal(row.bucket,'Auto components')
assert.equal(savedV1.grouping.id,0)
const sectorRows=JSON.parse((await call('tools/call','sector_rankings')).content[0].text).groups
assert(sectorRows[0].companies.some(v=>v.ticker===actual.ticker))
assert(!sectorRows[1].companies.some(v=>v.bucket==='Auto components'))
console.log('PASS: Auto components only in Consumption')

const scan={operation:'weekly-stages',checked:'2026-12-16',rows:[{symbol:'ABCW',company:'Example weekly',sector:1,bucket:'Capital goods',stage:'S2',weeks:17}]}
const previous=new Map(map)
assert(!(await quarterRequest('save_assessment','Weekly stages',scan)).isError)
assert((await quarterRequest('save_assessment','Weekly stages',{...scan,checked:'2026-12-10'})).isError)
assert((await quarterRequest('save_assessment','Weekly stages',{...scan,rows:[...scan.rows,...scan.rows]})).isError)
assert.equal((await get()).weekly.ABCW.weeks,17)
const weeklyRows=JSON.parse((await quarterRequest('sector_rankings','','')).content[0].text).groups.flatMap(g=>g.companies)
assert(weeklyRows.some(r=>r.ticker==='ABCW'&&r.pending&&r.weekly.stage==='S2'&&r.rank===null))
for(const [key,value] of previous)assert.equal(map.get(key),value)
console.log('PASS: private weekly readings, stale and duplicate protection, existing records preserved')
const draftRank={ticker:'ABCW',checked:scan.checked,choices:Array.from({length:23},(_,i)=>i===18?2:1),reasons:Array(23).fill('Test rationale'),sources:{a:'https://example.org/a',b:'https://example.org/b',c:'https://example.org/c'},note:'Test'}
const sendRank=r=>quarterRequest('save_assessment','Business Rank',{period:'Q2 FY 2027',records:[r]})
assert((await sendRank({...draftRank,choices:[1]})).isError)
const rankReply=await sendRank(draftRank)
assert(!rankReply.isError)
const afterRanking=JSON.parse((await quarterRequest('sector_rankings','','')).content[0].text).groups.flatMap(g=>g.companies)
assert(afterRanking.some(r=>r.ticker==='ABCW'&&r.rankOnly&&r.businessRank===JSON.parse(rankReply.content[0].text).ABCW))
const routing=new Function(page.split('<script>')[1].split('const fmt=')[0]+';return {assignBucket,exchangeGrouping}')()
for(const ticker of ['NSE','MCX','BSE']){
 const old={ticker,sector:4,bucket:'Exchanges',score:[6,8,null,7]}
 const moved=routing.assignBucket(old,{[ticker]:{id:4,label:'Exchanges'}})
 assert.deepEqual([moved.sector,moved.bucket,moved.score],[3,'Exchanges',old.score])
 assert.equal(routing.exchangeGrouping(old).sector,'IT & Technology')
}
assert.equal(routing.assignBucket({ticker:'ICICIBANK',sector:4},{}).sector,4)
console.log('PASS: exchange grouping and retained scores')
