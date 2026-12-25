import {exampleAction} from './action-fixture.mjs'
import assert from 'node:assert/strict'
import site from '../worker/index.js'
const records=new Map()
const env={BUCKET:{get:k=>records.has(k)?Response.json(records.get(k)):null,put:(k,s)=>records.set(k,JSON.parse(s)),list:async({prefix})=>({objects:[...records.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key,uploaded:new Date('2027-01-15T12:00:00Z')}))})}}
const request=(path,opts={})=>site.fetch(new Request('https://test'+path,{headers:{'oai-authenticated-user-id':'u'},...opts}),env)
const call=async(name,company,report)=> (await (await request('/mcp',{method:'POST',body:JSON.stringify({id:1,method:'tools/call',params:{name,arguments:{company,report:JSON.stringify(report)}}})})).json()).result
const guide=(await call('assessment_guide','EXAMPLE')).content[0].text
const schema=JSON.parse(guide.split('\n').at(-1).split(' After research call')[0])
const draft={...schema.vTemplate,company:'Example Manufacturing',ticker:'EXAMPLE',date:'2026-12-16',scope:'Consolidated',bucket:'Auto components',sector:'Industrials',quarterCap:'Small',weekly:{stage:'S2',weeks:35,trend:'Uptrend',checked:'2026-12-16'},sources:Object.fromEntries(Object.keys(schema.vTemplate.sources).map(k=>[k,[k,'https://example.org/'+k]]))}
const points='Sales grew 30%.|Earnings rose 15%.|Volume rose 5%.'
draft.machine=draft.machine.map((_,i)=>[4,i===1?exampleAction(4):points,'d'])
draft.cylinders=draft.cylinders.map(()=>[4,3,points,points,'q'])
draft.debtReview={basis:'gross',start:100,end:80,outlook:3}
for(const code of Object.keys(draft.plugs))draft.plugs[code]=['Neutral',points,'c']
draft.plugs.M1=['Live',points,'c']
draft.business=draft.business.map((_,i)=>[i===18?2:1,'Evidence from the company'])
const routes=['consumption','industrials','healthcare','technology','financials']
for(const [i,sector] of schema.sectors.entries()){
 const ticker='TEST'+i,v={...draft,ticker,company:'Sample '+i,sector,bucket:'Group '+i,plugs:{...draft.plugs,M2:['Adverse',points,'c']}}
 for(const review of [v,{...v,period:'Q3 FY 2027',date:'2027-01-15',approved:true,plugs:{...v.plugs,M2:['Watch',points,'c']}}]){
  const res=await call('save_assessment',ticker,review)
  assert(!res.isError,res.content[0].text)
 }
 assert((await call('save_assessment',ticker,v)).isError)
 assert(!(await call('save_assessment',ticker,{operation:'exceptional',review:'Test review',source:'https://example.org',reason:'Event'})).isError)
 const h=await (await request('/spark-history?q='+ticker)).json()
 assert.deepEqual(h.history[0].counts,[1,1,0]);assert.deepEqual(h.current.counts,[1,0,1]);assert.equal(h.reviews.length,1)
}
const source=(await (await request('/')).text()).split('<script>')[1].split('</script>')[0]
const nodes={},section={},location={search:'',hash:'#super20'}
const wrap={dataset:{},querySelectorAll:()=>[]}
nodes.tiles={querySelector:()=>wrap}
nodes.panel={append(){}}
globalThis.history={replaceState(s){this.state=s}}
location.assign=url=>location.next=url
const doc={getElementById:id=>nodes[id]??={setAttribute(){},focus(){}},createElement:()=>section,body:{append(){}}}
const ui=new Function('document','location','window','fetch',source.replace(/\nroute\(\)\s*$/,'')+';return {showRanks,getRanks,sparkOpen,display,momentumBar,choose}')(doc,location,{addEventListener(){}},request)
await ui.getRanks()
for(const [i,path] of [...routes.map(r=>'#'+r+'/all'),'#super20','#business','company'].entries()){
 location.hash=path
 const key='TEST'+(i<5?i:0)
 if(i===7)ui.display(records.get('u/TEST0.json'))
 else ui.showRanks()
 const html=nodes[i===7?'tiles':'cards'].innerHTML
 assert(html.includes('Live / Adverse / Watch Spark Plugs')&&html.includes('spLegend'),path)
 if(i<7){
  let last=-1
  for(const label of ['Company Profile','Fundamental Analysis','Technical Analysis','>Rank<','>Company<','>Market Cap<','>Business Quality<','>Business Performance<','>Growth Catalysts<','>Business Attractiveness<']){
   const next=html.indexOf(label)
   assert(next>last,path+' '+label)
   last=next
  }
 }
 const match=html.match(new RegExp('data-key="'+key+'" data-version="([^"]+)"'))
 assert(match,path)
 wrap.dataset={key,version:match[1]}
 const button={closest:()=>wrap}
 ui.display(records.get('u/'+key+'.json'))
 for(const [j,value] of ['Sales grew','No Adverse Spark Plugs currently recorded.','Earnings rose','Other transitions'].entries()){
  assert(html.includes('sparkOpen(this,'+j+')'))
  if(i<7){
   ui.sparkOpen({closest:s=>s==='#tiles'?null:wrap},j)
   assert(location.next.includes('spark='+j+'&origin='))
  }
  await ui.sparkOpen(button,j)
  assert((j===3?section:nodes.panel).innerHTML.includes(value),nodes.panel.innerHTML.slice(0,220))
  if(j===0||j===2)assert(nodes.panel.innerHTML.includes('class="pcards"'))
  ui.choose(0);assert(nodes.panel.innerHTML.includes('MACHINE'))
  ui.choose(1);assert(nodes.panel.innerHTML.includes('Four Cylinder'))
 }
 console.log('PASS',path)
}
assert(!ui.momentumBar('Missing',{key:'A',counts:[0,0,0]}).includes('spBar'))
