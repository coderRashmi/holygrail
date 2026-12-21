const norm=s=>String(s).toUpperCase().replace(/[^A-Z0-9]/g,'')
const tools=[
{name:'sector_rankings',description:'Read saved Think Tank India scores and weekly stages ordered by Business Rank.',annotations:{readOnlyHint:true},inputSchema:{type:'object',properties:{sector:{type:'string',enum:['consumption','industrials','healthcare','technology','financials','two-wheelers']}}}},
{name:'assessment_guide',description:'Get TTI-V1 rubric and full report schema for a ticker. Use before researching.',inputSchema:{type:'object',properties:{company:{type:'string'}},required:['company']}},
{name:'save_assessment',description:'Save one TTI-V1 JSON report for the matching ticker. For technical-only readings use company Weekly stages and a weekly-stages payload with checked date and rows.',inputSchema:{type:'object',properties:{company:{type:'string'},report:{type:'string'}},required:['company','report']}}]
async function mcp(req,env,user){
let {id,method,params:p={}}=await req.json(),capabilities={tools:{}},result
if(method==='initialize')result={protocolVersion:p.protocolVersion,capabilities,serverInfo:{name:'think-tank-india',version:'7'}}
if(method==='server/discover')result={supportedVersions:['2026-07-28'],capabilities}
if(method==='tools/list')result={tools}
if(method==='tools/call'){
let query=p.arguments?.company||'',msg
try{
if(p.name!=='sector_rankings'&&(!norm(query)||query.length>90))throw Error('Use the company name or NSE ticker.')
if(p.name==='sector_rankings'||(p.name==='assessment_guide'&&query==='Sector rankings')){
 const list=await saved(env,user),s=p.arguments?.sector
 while(list.cursor){const more=await saved(env,user,list.cursor);list.rows.push(...more.rows);list.skipped+=more.skipped;list.cursor=more.cursor}
 list.rows=applyWeekly(coreView(list.rows,list.core,list.prefs),list.weekly,list.prefs).filter(r=>!r.pending||r.weekly)
 attachActionOnly(attachRanks(list.rows,list.reports),list.actions)
 for(const r of list.rows){
  const k=r.format===standard?null:pilotKey(r)
  if(k){const m=pilotModel(k);r.score=[m.f,m.m,null,r.spark?.counts[0]??m.live];r.businessRank=businessModel(k).total;r.weekly ||= weeklySnapshots[k];r.quarterCap=quarterCaps[k];r.counts=r.referenceCounts||plugNames.map(n=>m.plugs.filter(p=>p.data[0]===n).length)}
 }
 msg=JSON.stringify({order:'Business Rank /610. Scores are Four Cylinder /10, MACHINE /10, reserved, Live. Counts are Live, Adverse, Watch, Neutral.',groups:routes.filter(k=>!s||k===s||s==='two-wheelers'&&k==='consumption').map(k=>({sector:k,companies:ranking(list.rows,routes.indexOf(k),4,s==='two-wheelers').map(({name,key,stamp,...r})=>r)})),skipped:list.skipped})
}
else if(p.name==='assessment_guide'&&query==='Research selections')msg=JSON.stringify(await readSelection(env,user))
else if(p.name==='save_assessment'&&['Competition review','Reinvestment review','Improvement review','Expansion review'].includes(query)){
 const {items}=JSON.parse(p.arguments.report)
 if(!user||!Array.isArray(items)||!items.length||items.length>3||new Set(items.map(i=>norm(i.ticker))).size!==items.length)throw Error('Check batch')
 msg=JSON.stringify(await Promise.all(items.map(async item=>{
  try{return JSON.parse(await reviewAction(env,user,item.ticker,{...item,operation:query==='Expansion review'?'reviewN1to3':query==='Improvement review'?'reviewI1to3':query==='Reinvestment review'?'reviewH1to3':'reviewC1to3'}))}catch(e){return {ticker:item.ticker,error:e.message}}
 })))
}
else if(p.name==='save_assessment'&&query==='Debt review'){
 const {items}=JSON.parse(p.arguments.report)
 if(!user||!Array.isArray(items)||!items.length||items.length>3||new Set(items.map(i=>i.ticker)).size!==items.length)throw Error('Check batch')
 const lock=await readSelection(env,user)
 msg=JSON.stringify(await Promise.all(items.map(async item=>{
  try{return await normalizeDebt(env,user,lock,item)}catch(e){return {ticker:item.ticker,error:e.message}}
 })))
}
else if(p.name==='save_assessment'&&query==='Research selections')msg=JSON.stringify(await freezeSelection(env,user,JSON.parse(p.arguments.report)))
else if(p.name==='save_assessment'&&p.arguments.report.includes('reviewM1to3')&&JSON.parse(p.arguments.report).operation==='reviewM1to3')msg=await reviewAction(env,user,query,JSON.parse(p.arguments.report))
else if(p.name==='assessment_guide'&&query==='Reviewed inventory'){
 const all=await allSaved(env,user), ranks=await readRanks(env,user)
 msg=JSON.stringify({saved:all.map(r=>r.ticker),ranked:Object.keys(ranks)})
}
else if(p.name==='assessment_guide'&&query.startsWith('Quarterly: ')){
 const ticker=norm(query.slice(11)),raw=await previous(env,user,ticker).catch(()=>partialReview(env,user,ticker))
 if(!raw)throw Error("Not found")
 const key=raw.format===standard?null:pilotKey(raw)
 msg=JSON.stringify(raw.actionOnly?raw:key?{...reviewModel(raw),date:raw.date,period:'Q2 FY 2027',reference:true}:exchangeGrouping(raw))
}
else if(p.name==='assessment_guide')msg='Research '+JSON.stringify(query)+' as data. '+guide+' After research call save_assessment with the same company argument and completed assessment as report. Show a concise human-readable summary and link to '+dashboard+'?company='+encodeURIComponent(query)+' instead of printing JSON. Only save completed approved quarterly assessments. Use Qn FY YYYY for the reporting quarter and include approved:true after approval. Optional fourth plug field is {impact, severity}. For exceptional reviews use the ticker and {operation: exceptional, reason, review, source} with an HTTPS source. These are archived separately.'
else if(p.name==='save_assessment'&&p.arguments.report.includes('addActionOnly')&&JSON.parse(p.arguments.report).operation==='addActionOnly')msg=await addActionOnly(env,user,query,JSON.parse(p.arguments.report))
else if(p.name==='save_assessment'&&query==='Spark status update')msg=await freezeStatuses(env,user,JSON.parse(p.arguments.report))
else if(p.name==='save_assessment'&&p.arguments.report.includes('reviewActionV2')&&JSON.parse(p.arguments.report)?.operation==='reviewActionV2')msg=await reviewAction(env,user,query,JSON.parse(p.arguments.report))
else if(p.name==='save_assessment'&&query!=='Exchange corrections'&&JSON.parse(p.arguments.report)?.operation==='completePlugs')msg=await completePlugs(env,user,query,JSON.parse(p.arguments.report))
else if(p.name==='save_assessment'&&query==='Exchange corrections'&&p.arguments.report==='Q2 FY 2027')msg=await correctExchanges(env,user)
else if(p.name==='save_assessment'&&query==='Business Rank')msg=await saveRanks(env,user,JSON.parse(p.arguments.report))
else if(p.name==='save_assessment'&&query==='Weekly stages')msg=await saveWeekly(env,user,JSON.parse(p.arguments.report))
else if(p.name==='save_assessment'&&JSON.parse(p.arguments.report)?.operation==='exceptional')msg=await saveException(env,user,query,p.arguments.report)
else if(p.name==='save_assessment'){
if(!user||!env.BUCKET)throw Error('Authenticated storage unavailable')
const request=JSON.parse(p.arguments.report)
const upgrade=frozen.includes(norm(query))
const v=validateV1(request,query,upgrade)
let original
if(upgrade){
 original=await previous(env,user,norm(query))
 if(norm(original.research?.ticker||original.ticker)!==norm(query))throw Error('Check original')
 if(original.format!==standard){
  const prior=reviewModel(original),key=norm(query)
  if(!prior||v.period!==vTemplate.period||!v.approved||v.sector!=='Consumption'||v.bucket!==buckets[0][0]||
    !machineMap.every(([id])=>(key==='BAJAJAUTO'&&['C2','I3'].includes(id)&&!prior.plugs[id])||v.plugs[id][0]===prior.plugs[id]?.[0])||
    !businessData[key][0].every((choice,i)=>v.business[i][0]===choice)||
    !prior.machine.every(([n],i)=>v.machine[i][0]===n)||
    v.weekly.stage!==weeklySnapshots[key].stage||v.weekly.weeks!==weeklySnapshots[key].weeks)
    throw Error('Migration requires matching reference data')
 }
}
const data=JSON.stringify(v)
if(data.length>160000)throw Error('Report too long')
const aliases=new Set([norm(query),norm(v.company),norm(v.company).replace(/(LIMITED|LTD)$/,'')])
if(upgrade){
 aliases.add(norm(original.company))
 aliases.add(norm(original.company).replace(/(LIMITED|LTD)$/,''))
}
for(const key of aliases){
 const prev=await env.BUCKET.get(user+'/'+key+'.json')
 if(prev){
  const old=await prev.json()
  if(frozen.includes(norm(old.research?.ticker||old.ticker||''))&&(!upgrade||norm(old.research?.ticker||old.ticker)!==norm(query)))throw Error('Frozen reference')
  if(old.research?.ticker&&norm(old.research.ticker)!==norm(v.ticker))throw Error('Conflicting ticker')
  if(key===norm(query)){
   if(sparkIndex(old.period)>sparkIndex(v.period)||old.date>v.date)throw Error('Cannot replace a newer assessment')
   await env.BUCKET.put(archivePrefix(user,key)+Date.now()+'-'+crypto.randomUUID()+'.json',JSON.stringify(old))
  }
 }
}
for(const key of aliases)await env.BUCKET.put(user+'/'+key+'.json',data,{customMetadata:{id:norm(query),company:norm(v.company)}})
const savedReport=await (await env.BUCKET.get(user+'/'+norm(query)+'.json')).json()
if(JSON.stringify(savedReport)!==data)throw Error('Readback mismatch')
msg=JSON.stringify({saved:v.ticker,format:v.format,...statsV1(savedReport),weekly:v.weekly,url:dashboard+'?company='+norm(query)})
}else throw Error('Unknown tool')
result={content:[{type:'text',text:msg}]}
}catch(e){result={isError:true,content:[{type:'text',text:e.message}]}}
}
if(id===undefined)return new Response(null,{status:202})
return Response.json({jsonrpc:'2.0',id,...(result?{result}:{error:{code:-32601,message:'Unknown method'}})})
}
async function saved(env,user,cursor){
 if(!user||!env.BUCKET)throw Error('Sign in to see your saved reviews.')
 let list=[],skipped=0,prefix=user+'/',page=await env.BUCKET.list({prefix,limit:40,include:['customMetadata'],...(cursor?{cursor}:{})})
 const prefs=await readPrefs(env,user)
 const objects=page.objects.filter(o=>{
 if(!o.key.startsWith(prefix)||!o.key.endsWith('.json'))return false

 return true})
 for(let i=0;i<objects.length;i+=5)await Promise.all(objects.slice(i,i+5).map(async o=>{
 try{
 const v=await (await env.BUCKET.get(o.key)).json()
 if(v.company&&!v.demo&&!excluded(v.ticker||v.research?.ticker)&&!excluded(v.company)){const key=o.key.slice(prefix.length,-5);list.push({...assignBucket(summary(v,key,+new Date(o.uploaded)||0),prefs.assignments),spark:sparkSummary(v,key),...(v.sparkSupplement?{complete:true,plugCoverage:100,referenceCounts:plugNames.map(s=>sparkSnapshot(v).rows.filter(x=>x.status===s).length)}:{})})}
 }catch{skipped++}
 }))
 return {selection:cursor?null:await readSelection(env,user),actions:cursor?null:await readActions(env,user),reports:cursor?null:await readRanks(env,user),weekly:cursor?null:await readWeekly(env,user),core:cursor?null:await readCore(env,user),rows:dedupe(list),prefs,skipped,cursor:page.truncated?page.cursor:null}
}
const prefsKey=user=>'bucket-prefs/'+encodeURIComponent(user)+'.json'
async function readPrefs(env,user){
 const item=await env.BUCKET.get(prefsKey(user))
 return item?await item.json():{custom:[],assignments:{}}
}
async function updatePrefs(req,env,user){
 const headers={'Cache-Control':'private, no-store'}
 if(!user||!env.BUCKET)return Response.json({}, {status:401})
 if(req.method==='GET')return Response.json(await readPrefs(env,user),{headers})
 if(req.method!=='POST'||req.headers.get('x-tti')!=='buckets'||(req.headers.get('origin')&&req.headers.get('origin')!==new URL(req.url).origin))return Response.json({}, {status:403})
 const {id,label,keys,action}=await req.json()
 if(!Number.isInteger(id)||!buckets[id]||!Array.isArray(keys)||keys.length>4||!['create','set','reset'].includes(action))return Response.json({},{status:400})
 let name=bucketLabel(label)
 if(action!=='reset'&&(!name||name==='Needs a bucket'||/[<>]/.test(name)))return Response.json({},{status:400})
 const prefs=await readPrefs(env,user)
 const found=[...buckets[id],...prefs.custom.filter(c=>c.id===id).map(c=>c.label)].find(c=>c.toLowerCase()===name.toLowerCase())
 if(!found&&action!=='reset')prefs.custom.push({id,label:name})
 const affected=new Set(keys.map(normalize).filter(Boolean))
 for(const key of [...affected]){
 const item=await env.BUCKET.get(user+'/'+key+'.json')
 if(item){const old=await item.json();for(const alias of [norm(old.lookup),norm(old.company),norm(old.company).replace(/(LIMITED|LTD)$/,''),norm(old.research?.ticker)])if(alias)affected.add(alias)}
 }
 for(const key of affected){
 if(action==='reset')delete prefs.assignments[key]
 else if(action==='set')prefs.assignments[key]={id,label:found||name}
 }
 await env.BUCKET.put(prefsKey(user),JSON.stringify(prefs))
 return Response.json(prefs,{headers})
}
export default {async fetch(req,env){
const url=new URL(req.url),user=req.headers.get('oai-authenticated-user-id'),q=(url.searchParams.get('q')||'').slice(0,90)
if(url.pathname==='/tranches'){
 const headers={'Cache-Control':'private, no-store'}
 if(!user||!env.BUCKET)return new Response(null,{status:401})
 const path='tranches/'+encodeURIComponent(user)+'/'
 if(req.method==='GET'){
  const page=await env.BUCKET.list({prefix:path,include:['customMetadata']})
  return Response.json(Object.fromEntries(page.objects.map(o=>[o.key.slice(path.length),o.customMetadata?.count])),{headers})
 }
 if(req.method!=='POST'||req.headers.get('x-tti')!=='tranches'||req.headers.get('origin')!==url.origin)return new Response(null,{status:403})
 const {ticker,count}=await req.json()
 if(!/^[A-Z0-9]{1,30}$/.test(ticker)||typeof count!=='string'||!/^([0-5]|)$/.test(count))return new Response(null,{status:400})
 await env.BUCKET.put(path+ticker,JSON.stringify({count}),{customMetadata:{count}})
 return Response.json({count},{headers})
}
if(url.pathname==='/NSE_Financial_Dashboard.html'){
 const headers={'content-type':'text/html;charset=utf-8','cache-control':'private, no-store','referrer-policy':'no-referrer'}
 if(!user||!env.BUCKET||!await env.BUCKET.get(user+'/NSE.json'))return new Response('Open this link from your signed-in NSE review.',{status:403,headers})
 return new Response(nseHistory,{headers})
}
if(url.pathname==='/mcp'&&req.method==='POST')return mcp(req,env,user)
if(url.pathname==='/buckets')return updatePrefs(req,env,user)
if(url.pathname==='/spark-history'){
 if(!user||!norm(q)||excluded(q))return new Response(null,{status:403})
 try{return Response.json(await sparkHistory(env,user,q),{headers:{'Cache-Control':'private, no-store'}})}
 catch{return new Response(null,{status:503})}
}
if(url.pathname==='/rankings'){
 const headers={'Cache-Control':'private, no-store'}
 try{return Response.json(await saved(env,user,url.searchParams.get('cursor')),{headers})}
 catch{return Response.json({error:'Saved reviews are unavailable. Sign in and retry.'},{headers,status:user?503:401})}
}
if(url.pathname==='/lookup'){
if(user&&env.BUCKET&&norm(q)&&!excluded(q)){let f=await env.BUCKET.get(user+'/'+norm(q)+'.json');if(f){const v=await f.json(),prefs=await readPrefs(env,user)
const old=assignBucket(summary(v,norm(q)),prefs.assignments),row=coreView([old],await readCore(env,user),prefs).find(r=>!r.pending)||old
return Response.json({...exchangeGrouping(v),grouping:{id:row.sector,label:row.bucket,manual:!!row.manual}},{headers:{'Cache-Control':'private, no-store'}})}}
return Response.json({},{headers:{'Cache-Control':'private, no-store'}})}
return new Response(page,{headers:{'content-type':'text/html;charset=utf-8','cache-control':'no-store'}})
}}

function coreKey(user){
 if(!user)throw Error('Sign in first')
 return 'dhruva/'+encodeURIComponent(user)+'.json'
}
async function readCore(env,user){
 const object=await env.BUCKET.get(coreKey(user))
 return object?(await object.json()).filter(row=>!excluded(row[0])&&!excluded(row[1])):[]
}
async function coreTask(env,user,write){
 const key=coreKey(user)
 if(write){
 const {operation,rows}=JSON.parse(write)
 if(operation==='append-core'){
 const existing=await readCore(env,user)
 if(!existing.length||!Array.isArray(rows)||!rows.length||rows.length>25)throw Error('Check additions')
 const ids=new Set(existing.map(r=>norm(r[0]))),added=[]
 for(const [t,n,c] of rows){
 if(!/^[A-Z0-9&-]{1,25}$/.test(t)||!norm(t)||typeof n!=='string'||!n||n.length>90||!/^[0-4][0-9a]$/.test(c)||!buckets[+c[0]][parseInt(c[1],16)]||['HEROMOTOCO','ATHERENERG'].includes(norm(t)))throw Error('Check symbol and bucket')
 if(!ids.has(norm(t))){added.push([t,n,c]);ids.add(norm(t))}
 }
 if(added.length)await env.BUCKET.put(key,JSON.stringify([...added,...existing]))
 return JSON.stringify({added:added.map(r=>r[0]),total:ids.size})
 }
 if(operation!=='core-roster'||!Array.isArray(rows)||rows.length!==152||new Set(rows.map(r=>norm(r[0]))).size!==152||rows.some(([t,n,c])=>!norm(t)||!n||!buckets[+c[0]]||['HEROMOTOCO','ATHERENERG'].includes(norm(t))))throw Error('Invalid roster')
 if((await readCore(env,user)).length)throw Error('Already imported')
 await env.BUCKET.put(key,JSON.stringify(rows))
 return 'Imported '+rows.length+' Core companies'
 }
 const core=await readCore(env,user),ids=new Set()
 let cursor
 do{
 const page=await env.BUCKET.list({prefix:user+'/',limit:500,include:['customMetadata'],...(cursor?{cursor}:{})})
 for(const o of page.objects)ids.add(o.customMetadata?.id||o.key.slice(user.length+1,-5))
 cursor=page.truncated?page.cursor:null
 }while(cursor)
 const pending=core.filter(([t])=>!ids.has(norm(t)))
 return JSON.stringify({total:core.length,saved:core.length-pending.length,pending:pending.length,queue:pending.map(([t,n])=>[t,n])})
}

const weeklyKey=user=>'weekly-stages/'+encodeURIComponent(user)+'.json'
async function readWeekly(env,user){
 const item=await env.BUCKET.get(weeklyKey(user))
 return item?Object.fromEntries(Object.entries(await item.json()).filter(([k,r])=>!excluded(k)&&!excluded(r.symbol))):{}
}
async function saveWeekly(env,user,{operation,checked,rows}){
 if(!user||!env.BUCKET||operation!=='weekly-stages'||!/^\d{4}-\d\d-\d\d$/.test(checked)||new Date(checked).toISOString().slice(0,10)!==checked||!Array.isArray(rows)||!rows.length||rows.length>100)throw Error('Invalid weekly update')
 const data=await readWeekly(env,user),seen=new Set()
 for(const {symbol,company,sector,bucket,stage,weeks,manualNSE,exchange='NSE'} of rows){
  const key=norm(symbol)
  if(!key||typeof symbol!=='string'||!/^[A-Z0-9&-]{1,25}$/.test(symbol)||seen.has(key)||!['NSE','BSE'].includes(exchange)||typeof company!=='string'||!company.trim()||company.length>100||!Number.isInteger(sector)||!sectors[sector]||typeof bucket!=='string'||!bucket.trim()||bucket.length>50||!['S1','S2','S3','S4'].includes(stage)||!Number.isInteger(weeks)||weeks<0||weeks>5000||data[key]?.checked>checked)throw Error('Invalid or stale weekly reading '+key)
  seen.add(key)
  data[key]={symbol,company,sector,bucket,stage,weeks,checked,exchange,...(key==='NSE'&&(manualNSE===true||data[key]?.manualNSE)?{manualNSE:true,overrideDate:manualNSE===true?checked:null}:{})}
 }
 await env.BUCKET.put(weeklyKey(user),JSON.stringify(data))
 return JSON.stringify({checked,saved:seen.size})
}

const businessKey=user=>'business-q2fy27/'+encodeURIComponent(user)+'.json'
async function readRanks(env,user){
 const file=await env.BUCKET.get(businessKey(user))
 return file?Object.fromEntries(Object.entries(await file.json()).filter(([k])=>!excluded(k))):{}
}
async function saveRanks(env,user,{period,records}){
 if(!user||period!=='Q2 FY 2027'||!Array.isArray(records)||!records.length||records.length>50)throw Error('Invalid rank request')
 const data=await readRanks(env,user),weekly=await readWeekly(env,user),saved={}
 for(const rec of records){
  const {ticker,choices,reasons,sources,checked,note}=rec
  if(!/^[A-Z0-9]{2,24}$/.test(ticker)||!Object.hasOwn(weekly,ticker)||weekly[ticker].checked!==checked||weekly[ticker].stage!=='S2'||['TVSMOTOR','BAJAJAUTO','EICHERMOT','CRAFTSMAN'].includes(ticker)||saved[ticker]!=null)throw Error('Check ticker and snapshot '+ticker)
  if(!Array.isArray(choices)||!Array.isArray(reasons)||choices.length!==23||reasons.length!==23||choices[18]!==2||businessRubric.some((r,i)=>!Number.isInteger(choices[i])||!r[2][choices[i]-1]||typeof reasons[i]!=='string'||reasons[i].length<10||reasons[i].length>550))throw Error('Invalid business criteria '+ticker)
  if(!sources||Object.keys(sources).length<3||Object.values(sources).some(url=>typeof url!=='string'||!/^https:\/\//.test(url)||!new URL(url).hostname)||typeof note!=='string'||note.length>1200)throw Error('Check evidence '+ticker)
  data[ticker]={choices,reasons,sources,checked,note}
  saved[ticker]=buildBusiness(choices,reasons).total
 }
 await env.BUCKET.put(businessKey(user),JSON.stringify(data))
 return JSON.stringify(saved)
}

// Authenticated, idempotent corrections for the approved September review only.
async function correctExchanges(env,user){
 if(!user||!env.BUCKET)throw Error('Sign in required')
 const b=env.BUCKET,result={}
 for(const ticker of ['NSE','BSE','MCX']){
  const key=user+'/'+ticker+'.json',obj=await b.get(key)
  if(!obj)throw Error('Missing '+ticker)
  const v=await obj.json()
  if(v.format!==standard||v.period!==vTemplate.period||v.ticker!==ticker)throw Error('Unexpected '+ticker)
  let change=false
  if(ticker==='NSE'&&v.business[0][0]===3&&statsV1(v).total===530){
   v.business[0]=[4,'NSE operates a multi-sided trading platform linking issuers, brokers and investors. More orders improve liquidity for participants.']
   change=true
  }
  if(ticker==='MCX'&&v.cylinders[3][0]===null){
   v.cylinders[3]=[5,5,'₹9 cr borrowings against ₹3,512 cr equity.|Debt to equity was below 0.3%.|Interest rounded to ₹0 cr. Full credit reflects immaterial debt, not repayment.','Maintain full credit while funding needs remain negligible.|Review any new borrowing for exchange infrastructure.|Reassess if interest becomes material relative to ₹611 cr quarterly operating profit.','d']
   v.note=v.note.replace('Debt reduction excluded as immaterial.','Debt reduction receives full credit for negligible financial leverage.')
   change=true
  }
  if(change){
   await b.put('review-history/'+user+'/'+ticker+'/'+Date.now()+'.json',JSON.stringify(await (await b.get(key)).json()))
   for(const alias of new Set([ticker,norm(v.company),norm(v.company).replace(/(LIMITED|LTD)$/,'')])){
    const path=user+'/'+alias+'.json',prior=await b.get(path)
    if(!prior)continue
    const current=await prior.json()
    if(current.ticker===ticker&&current.period===v.period&&current.date===v.date){
     current.business[0]=v.business[0]
     if(ticker==='MCX'){current.cylinders[3]=v.cylinders[3];current.note=v.note}
     await b.put(path,JSON.stringify(current),{customMetadata:prior.customMetadata,onlyIf:{etagMatches:prior.etag}})
    }
   }
  }
  const saved=await(await b.get(key)).json()
  result[ticker]=[saved.business[0][0],statsV1(saved)]
 }
 return JSON.stringify(result)
}
