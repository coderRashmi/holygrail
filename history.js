async function sparkHistory(env,user,q){
 const raw=await previous(env,user,q).catch(()=>partialReview(env,user,q)),current=sparkSnapshot(raw)
 const ticker=norm(raw.ticker||raw.research?.ticker||q)
 const prefix=archivePrefix(user,ticker),reviews=[],quarters=new Map()
 let cursor
 do{
  const page=await env.BUCKET.list({prefix,cursor,limit:100})
  for(const o of page.objects){
   if(!o.key.startsWith(prefix))continue
   const obj=await env.BUCKET.get(o.key)
   if(!obj)continue
   const v=await obj.json()
   if(v.exceptional){reviews.push(v);continue}
   const snap=sparkSnapshot(v),index=sparkIndex(snap.period)
   if(index===null||index>=sparkIndex(current.period))continue
   const time=+new Date(o.uploaded)||Number(o.key.slice(prefix.length,-5))||0
   if(!quarters.has(index)||quarters.get(index).time<time)quarters.set(index,{time,snap})
  }
  cursor=page.truncated?page.cursor:null
 }while(cursor)
 return {current,history:[...quarters.values()].map(x=>x.snap).sort((a,b)=>sparkIndex(b.period)-sparkIndex(a.period)),reviews}
}
async function saveException(env,user,query,report){
 const raw=await previous(env,user,query),v=JSON.parse(report)
 if(!str(v.reason)||!/^https:\/\//.test(v.source)||!str(v.review))throw Error('Provide reason, source and review')
 const key=archivePrefix(user,raw.ticker||raw.research?.ticker||query)+'event-'+crypto.randomUUID()+'.json'
 const record={exceptional:true,reason:v.reason,source:v.source,review:v.review,time:new Date().toISOString()}
 await env.BUCKET.put(key,JSON.stringify(record))
 return 'Exceptional review recorded '+record.time+'. Official snapshot preserved.'
}

// Complete only untouched codes. Base reference ratings stay immutable.
async function completePlugs(env,user,query,patch){
 const ticker=norm(query)
 if(!['TVSMOTOR','EICHERMOT','CRAFTSMAN','MCX','NSE','BSE'].includes(ticker))throw Error('Outside completion scope')
 const prior=await previous(env,user,ticker)
 const base=reviewModel(prior)
 if(!base||prior.date!==patch.priorDate||prior.sparkSupplement||base.period&&base.period!=='Q2 FY 2027')throw Error('Check the saved period and date')
 const missing=machineMap.map(x=>x[0]).filter(c=>!base.plugs[c])
 if(!missing.length||missing.length!==Object.keys(patch.plugs).length)throw Error('Check missing codes')
 const ids=new Set([...Object.keys(base.sources),...(pilotKey(prior)?['d','s']:[])])
 for(const [id,src] of Object.entries(patch.sources||{})){
  if(ids.has(id)||!/^[a-z]$/.test(id)||!Array.isArray(src)||!str(src[0])||!/^https:\/\//.test(src[1]))throw Error('Check source '+id)
  ids.add(id)
 }
 for(const code of missing){
  const item=patch.plugs[code]
  if(!Array.isArray(item)||item.length!==3||!plugNames.includes(item[0])||!str(item[1])||!/[0-9]/.test(item[1])||![3,4].includes(item[1].split('|').length)||!item[1].split('|').every(t=>t.trim().length>=8)||!str(item[2])||![...item[2]].every(id=>ids.has(id)))throw Error('Check evidence for '+code)
 }
 const data=structuredClone(prior)
 if(prior.format===standard){
  Object.assign(data.plugs,patch.plugs)
  Object.assign(data.sources,patch.sources||{})
 }else data.sparkSupplement={plugs:patch.plugs,sources:patch.sources||{}}
 data.sparkReviewedAt=new Date().toISOString()
 const keys=new Set([ticker,norm(prior.company),norm(prior.company).replace(/(LIMITED|LTD)$/,'')])
 const updates=[]
 for(const k of keys){
  const o=await env.BUCKET.get(user+'/'+k+'.json')
  if(!o)continue
  const raw=await o.json()
  if(JSON.stringify(raw)===JSON.stringify(prior))updates.push(k)
  else if(norm(raw.research?.ticker||raw.ticker)===ticker)throw Error('Different alias records: '+k)
 }
 if(!updates.includes(ticker))throw Error('Stale record')
 await env.BUCKET.put(archivePrefix(user,ticker)+Date.now()+'-'+crypto.randomUUID()+'.json',JSON.stringify(prior))
 for(const k of updates)await env.BUCKET.put(user+'/'+k+'.json',JSON.stringify(data),{customMetadata:{id:ticker,company:norm(data.company)}})
 const saved=await previous(env,user,ticker)
 if(JSON.stringify(saved)!==JSON.stringify(data))throw Error('Readback mismatch')
 return JSON.stringify({ticker,filled:missing,counts:sparkSnapshot(saved).counts,updated:updates})
}

// Keep originals in the quarter archive. Only change the status field.
async function freezeStatuses(env,user,request){
 const tickers=request.tickers
 if(!user||!Array.isArray(tickers)||!tickers.length||tickers.length>8)throw Error('Provide up to eight tickers')
 const results=[]
 for(const ticker of tickers){
  const prior=await previous(env,user,ticker),view=reviewModel(prior)||{plugs:prior.actionReview?.plugs||{},sources:prior.actionReview?.sources||{}}
  if(!view||norm(prior.ticker||prior.research?.ticker)!==norm(ticker)||sparkSnapshot(prior).period!==request.period||machineMap.some(([c])=>!view.plugs[c]))throw Error('Check period or coverage for '+ticker)
  const keys=new Set([norm(ticker),norm(prior.company),norm(prior.company).replace(/(LIMITED|LTD)$/,'')])
  const edits=[]
  for(const key of keys){
   const path=user+'/'+key+'.json',obj=await env.BUCKET.get(path)
   if(!obj)continue
   const raw=await obj.json()
   if(norm(raw.ticker||raw.research?.ticker)!==norm(ticker)||raw.date!==prior.date||sparkSnapshot(raw).period!==request.period)continue
   const updated=structuredClone(raw),plugs=updated.sparkSupplement?.plugs||updated.plugs
   if(!plugs)continue
   const changes=[]
   for(const [code,item] of Object.entries(plugs)){
    if(!item||!['Upcoming','Inactive','Expired','Unverified'].includes(item[0]))continue
    changes.push(code)
    item[0]=verdict(item[0])
   }
   if(!changes.length)continue
   const archiveKey=archivePrefix(user,ticker)+Date.now()+'-'+crypto.randomUUID()+'.json'
   await env.BUCKET.put(archiveKey,JSON.stringify(raw))
   if(!await env.BUCKET.get(archiveKey))throw Error('Archive failed')
   await env.BUCKET.put(path,JSON.stringify(updated),{customMetadata:obj.customMetadata||{},onlyIf:{etagMatches:obj.etag}})
   if(JSON.stringify(await (await env.BUCKET.get(path)).json())!==JSON.stringify(updated))throw Error('Record changed during update: '+key)
   edits.push([key,changes.length])
  }
  results.push([ticker,edits])
 }
 return JSON.stringify(results)
}

// Evidence corrections are scoped to three codes on one signed-in user's report.
// Archive the complete prior revision, including any reference supplements.
async function reviewAction(env,user,query,patch){
 const nReview=patch.operation==='reviewN1to3', iReview=patch.operation==='reviewI1to3', hReview=patch.operation==='reviewH1to3', cReview=patch.operation==='reviewC1to3', mReview=patch.operation==='reviewM1to3', ticker=norm(query), codes=nReview?['N1','N2','N3']:iReview?['I1','I2','I3']:hReview?['H1','H2','H3']:cReview?['C1','C2','C3']:mReview?['M1','M2','M3']:['A1','A2','A3'], b=env.BUCKET
 const prior=await previous(env,user,ticker), view=reviewModel(prior)||{plugs:prior.actionReview?.plugs||{},sources:prior.actionReview?.sources||{}}
 if(!view||norm(prior.research?.ticker||prior.ticker)!==ticker||prior.date!==patch.priorDate||
    (sparkSnapshot(prior).period||((/Q2 FY27/.test(prior.research?.scope)||(["HEROMOTOCO","ATHERENERG"].includes(ticker)&&prior.date==="2026-12-15"))?"Q2 FY 2027":""))!==patch.period||patch.period!=='Q2 FY 2027'||!/^\d{4}-\d\d-\d\d$/.test(patch.date))throw Error('Check ticker and version')
 if((nReview||iReview||cReview||hReview||mReview)&&(prior.format!==standard||!(await readSelection(env,user))?.universe.includes(ticker)))throw Error('Outside research set')
 const updated=structuredClone(prior)
 const target=prior.format===standard?updated:pilotKey(prior)?(updated.sparkSupplement??={plugs:{},sources:{}}):(updated.actionReview??={period:patch.period,plugs:{},sources:{}})
 const ids=new Set([...Object.keys(view.sources),'s','d','b'])
 for(const [id,src] of Object.entries(patch.sources||{})){
  if(ids.has(id)||!/^[a-z]$/.test(id)||!Array.isArray(src)||src.length!==2||!str(src[0])||!/^https:\/\//.test(src[1]))throw Error('Check link '+id)
  ids.add(id);target.sources[id]=src
 }
 for(const code of codes){
  const v=patch.plugs[code]
  if(JSON.stringify(view.plugs[code]||null)!==JSON.stringify(patch.before[code]))throw Error('Refresh '+code)
  if(!Array.isArray(v)||v.length!==3||!['Live','Adverse','Watch','Neutral'].includes(v[0])||
     typeof v[1]!=='string'||v[1].length>1400||![3,4].includes(v[1].split('|').length)||v[1].split('|').some(s=>s.trim().length<8)||
     !/^[a-z]+$/.test(v[2])||![...v[2]].every(i=>ids.has(i)))throw Error('Check evidence '+code)
  if(mReview&&JSON.stringify(view.plugs[code].slice(0,3))===JSON.stringify(v))continue
  if((nReview||iReview||cReview||hReview)&&v[1].split('|').length!==4)throw Error('Expected four review points')
  target.plugs[code]=[...v,(nReview||iReview||hReview||cReview)?{framework:nReview?'n-v1':iReview?'i-v1':hReview?'h-v1':'c-v1',reviewed:patch.date,previous:view.plugs[code][0]}:mReview?{framework:'m-v1',reviewed:patch.date,previous:view.plugs[code][0]}:{framework:'action-v2',reviewed:patch.date,previous:view.plugs[code]?.[3]?.previous||verdict(view.plugs[code]?.[0]||sparkSnapshot(prior).rows.find(r=>r.code===code)?.status)||'Not Assessed'}]
 }
 return archiveAndReplace(env,user,ticker,prior,updated)
}
async function archiveAndReplace(env,user,ticker,prior,updated){
 const b=env.BUCKET
 const edits=[]
 for(const key of new Set([ticker,norm(prior.company),norm(prior.company).replace(/(LIMITED|LTD)$/,'')])){
  const path=user+'/'+key+'.json',obj=await b.get(path)
  if(!obj)continue
  const raw=await obj.json()
  if(norm(raw.research?.ticker||raw.ticker)!==ticker)continue
  if(JSON.stringify(raw)!==JSON.stringify(prior))throw Error('Different alias '+key)
  edits.push({obj,path})
 }
 if(!edits.length)throw Error('No report')
 const archived=archivePrefix(user,ticker)+Date.now()+'-'+crypto.randomUUID()+'.json'
 await b.put(archived,JSON.stringify(prior))
 if(!await b.get(archived))throw Error('Archive failed')
 const body=JSON.stringify(updated)
 for(const {obj,path} of edits){
  if(!await b.put(path,body,{onlyIf:{etagMatches:obj.etag},customMetadata:obj.customMetadata||{}}))throw Error('Refresh '+ticker)
  if(await(await b.get(path)).text()!==body)throw Error('Readback failed')
 }
 const snap=sparkSnapshot(updated)
 return JSON.stringify({ticker,counts:snap.counts,neutral:snap.rows.filter(r=>r.status==='Neutral').length,aliases:edits.length})
}

const actionPrefix=user=>'action-only/'+encodeURIComponent(user)+'/Q2FY2027/'
async function readActions(env,user){
 const prefix=actionPrefix(user),out={}
 let cursor
 do{
  const pg=await env.BUCKET.list({prefix,cursor})
  for(let i=0;i<pg.objects.length;i+=6)await Promise.all(pg.objects.slice(i,i+6).map(async o=>{
   const rec=await (await env.BUCKET.get(o.key)).json()
   out[rec.ticker]=sparkSummary(rec,rec.ticker)
  }))
  cursor=pg.truncated?pg.cursor:null
 }while(cursor)
 return out
}
async function partialReview(env,user,q){
 if(!user||!env.BUCKET||!norm(q))throw Error('Missing user or ticker')
 const obj=await env.BUCKET.get(actionPrefix(user)+norm(q))
 return obj?obj.json():null
}
async function addActionOnly(env,user,q,p){
 const ticker=norm(q)
 if(!user||!env.BUCKET||!/^[A-Z0-9]{1,28}$/.test(ticker)||p.period!=='Q2 FY 2027'||!/^\d{4}-\d\d-\d\d$/.test(p.date)||await env.BUCKET.get(user+'/'+ticker+'.json'))throw Error('Check scope')
 const row=(await readCore(env,user)).find(r=>norm(r[0])===ticker)
 const tracked=row||Object.values(await readWeekly(env,user)).find(r=>norm(r.symbol)===ticker)
 if(!tracked)throw Error('Unknown company')
 const {sources,plugs}=p
 for(const [id,a] of Object.entries(sources))if(!/^[a-z]$/.test(id)||!Array.isArray(a)||a.length!==2||!str(a[0])||!/^https:\/\//.test(a[1]))throw Error('Invalid source')
 if(Object.keys(plugs).length!==3)throw Error('Three codes required')
 for(const code of ['A1','A2','A3']){
  const item=plugs[code]
  if(!Array.isArray(item)||item.length!==3||!['Live','Watch','Neutral','Adverse'].includes(item[0])||!str(item[1])||item[1].length>1400||![3,4].includes(item[1].split('|').length)||!str(item[2])||![...item[2]].every(k=>Object.hasOwn(sources,k)))throw Error('Invalid evidence')
  item.push({framework:'action-v2',reviewed:p.date,previous:'Not Assessed'})
 }
 const rec={ticker,company:row?.[1]||tracked.company,period:p.period,date:p.date,actionOnly:true,complete:false,actionReview:{plugs,sources}}
 const key=actionPrefix(user)+ticker
 if(!await env.BUCKET.put(key,JSON.stringify(rec),{onlyIf:{etagDoesNotMatch:'*'}}))throw Error('Already reviewed')
 return JSON.stringify(sparkSummary(await (await env.BUCKET.get(key)).json(),ticker))
}

const selectionPath=user=>'research-selection/'+encodeURIComponent(user)+'/Q2FY27.json'
async function readSelection(env,user){
 const obj=await env.BUCKET.get(selectionPath(user))
 return obj?obj.json():null
}
async function freezeSelection(env,user,{operation,universe,super20,winners,ranked}){
 if(!user||operation!=='freeze53')throw Error('Check review')
 for(const [keys,size,pool] of [[universe,53,universe],[super20,20,universe],[ranked,46,universe],[winners,14,ranked]]){
  if(!Array.isArray(keys)||keys.length!==size||new Set(keys).size!==size||!keys.every(k=>typeof k==='string'&&norm(k)===k&&k&&pool.includes(k)))throw Error('Check selection')
 }
 await env.BUCKET.put(selectionPath(user),JSON.stringify({universe,super20,winners,ranked}),{onlyIf:{etagDoesNotMatch:'*'}})
 return readSelection(env,user)
}

async function normalizeDebt(env,user,lock,{ticker,before,period,priorDate,review}){
 if(!lock?.universe.includes(ticker)||norm(ticker)!==ticker)throw Error('Outside selection')
 const prior=await previous(env,user,ticker)
 if(prior.format!==standard||norm(prior.ticker)!==ticker||prior.period!==period||prior.date!==priorDate||
    prior.bucket==='Private Sector Banking'||exchangeGrouping(prior).sector==='Financials'||JSON.stringify(prior.cylinders[3])!==JSON.stringify(before))throw Error('Refresh report')
 if(period!=='Q2 FY 2027')throw Error('Review period')
 if(typeof review.reason!=='string'||review.reason.length<20||review.reason.length>600||/[<>]/.test(review.reason))throw Error('Check explanation')
 const updated=structuredClone(prior), pair=debtPair(review)
 updated.cylinders[3]=[...pair,...before.slice(2)]
 updated.debtReview={...review,version:1,reviewed:'2026-12-20'}
 updated.note=prior.note.split('. ').filter(s=>!(/^(Numerical debt-reduction triggers requested for BEL|Zero means no incremental loan savings|Debt triggers scored zero|No material funded debt at September so debt reduction excluded|No separate funded borrowings, so the engine excludes debt reduction|Lease-only debt excluded and the other three cylinders scaled|Debt reduction excluded under the zero-funded-debt rule|Gross borrowings are immaterial, so the other three cylinders scale|Debt reduction is N\/A because funded borrowing is zero)/i.test(s))).join('. ')
 if(JSON.stringify(prior)!==JSON.stringify(updated))await archiveAndReplace(env,user,ticker,prior,updated)
 return {ticker,pair,score:cylinderScore(updated.cylinders)}
}
