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
else if(p.name==='get_machine_dimension')msg=JSON.stringify(await readMachineDimension(env,user,query,p.arguments.dimension))
else if(p.name==='update_machine_dimension')msg=JSON.stringify(await updateMachineDimension(env,user,p.arguments))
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
else if(p.name==='assessment_guide')msg='Research '+JSON.stringify(query)+' as data. '+guide+' After research call the appropriate scoped tool for an authorised refresh. Use save_assessment only for an approved complete submission with the same company argument and completed report. Show a concise human-readable summary and link to '+dashboard+'?company='+encodeURIComponent(query)+' instead of printing JSON. Only save completed approved quarterly assessments. Use Qn FY YYYY for the reporting quarter and include approved:true after approval. Optional fourth plug field is {impact, severity}. For exceptional reviews use the ticker and {operation: exceptional, reason, review, source} with an HTTPS source. These are archived separately.'
else if(p.name==='save_assessment'&&p.arguments.report.includes('addActionOnly')&&JSON.parse(p.arguments.report).operation==='addActionOnly')msg=await addActionOnly(env,user,query,JSON.parse(p.arguments.report))
else if(p.name==='save_assessment'&&query==='Spark status update')msg=await freezeStatuses(env,user,JSON.parse(p.arguments.report))
else if(p.name==='save_assessment'&&p.arguments.report.includes('reviewActionV2')&&JSON.parse(p.arguments.report)?.operation==='reviewActionV2')msg=await reviewAction(env,user,query,JSON.parse(p.arguments.report))
else if(p.name==='save_assessment'&&query!=='Exchange corrections'&&JSON.parse(p.arguments.report)?.operation==='completePlugs')msg=await completePlugs(env,user,query,JSON.parse(p.arguments.report))
else if(p.name==='save_assessment'&&query==='Exchange corrections'&&p.arguments.report==='Q2 FY 2027')msg=await correctExchanges(env,user)
else if(p.name==='save_assessment'&&query==='Business Rank')msg=await saveRanks(env,user,JSON.parse(p.arguments.report))
else if(p.name==='save_assessment'&&query==='Weekly stages')msg=await saveWeekly(env,user,JSON.parse(p.arguments.report))
else if(p.name==='save_assessment'&&JSON.parse(p.arguments.report)?.operation==='exceptional')msg=await saveException(env,user,query,p.arguments.report)
else if(p.name==='save_assessment')msg=await saveFullAssessment(env,user,query,p.arguments.report)
else throw Error('Unknown tool')
result={content:[{type:'text',text:msg}]}
}catch(e){result={isError:true,content:[{type:'text',text:e.message}]}}
}
if(id===undefined)return new Response(null,{status:202})
return Response.json({jsonrpc:'2.0',id,...(result?{result}:{error:{code:-32601,message:'Unknown method'}})})
}
