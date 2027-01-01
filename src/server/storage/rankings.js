async function saved(env,user,cursor){
 if(!user||!env.BUCKET)throw Error('Sign in to see your saved reviews.')
 let list=[],skipped=0,prefix=user+'/',page=await env.BUCKET.list({prefix,limit:40,include:['customMetadata'],...(cursor?{cursor}:{})})
 const prefs=await readPrefs(env,user)
 const objects=page.objects.filter(o=>{
 if(!o.key.startsWith(prefix)||!o.key.endsWith('.json'))return false

 return true})
 const preloaded=env.BUCKET.getMany?await env.BUCKET.getMany(objects.map(o=>o.key)):null
 for(let i=0;i<objects.length;i+=5)await Promise.all(objects.slice(i,i+5).map(async o=>{
 try{
 const v=await (preloaded?preloaded.get(o.key):await env.BUCKET.get(o.key)).json()
 if(v.company&&!v.demo&&!excluded(v.ticker||v.research?.ticker)&&!excluded(v.company)){const key=o.key.slice(prefix.length,-5);const _cls=classifyFromRecord(v,{stage:(v.weekly&&v.weekly.stage)||null});const _intel={winnerPortfolioEligible:_cls.winnerPortfolioEligible,ips:_cls.ips,reason:_cls.reason,machineScore:_cls.snapshot&&Number.isFinite(_cls.snapshot.machine)?_cls.snapshot.machine:null,cylinderScore:_cls.snapshot&&Number.isFinite(_cls.snapshot.cylinders)?_cls.snapshot.cylinders:null};list.push({...assignBucket(summary(v,key,+new Date(o.uploaded)||0),prefs.assignments),spark:sparkSummary(v,key),intel:_intel,...(v.sparkSupplement?{complete:true,plugCoverage:100,referenceCounts:plugNames.map(s=>sparkSnapshot(v).rows.filter(x=>x.status===s).length)}:{})})}
 }catch{skipped++}
 }))
 return {pulse:cursor||!env.stagingActionAliases?null:await readPublishedPulse(env,user),selection:cursor?null:await readSelection(env,user),actions:cursor?null:await readActions(env,user),reports:cursor?null:await readRanks(env,user),weekly:cursor?null:await readWeekly(env,user),core:cursor?null:await readCore(env,user),rows:dedupe(list),prefs,skipped,cursor:page.truncated?page.cursor:null}
}

// Published month snapshots are separate from assessment and weekly records.
async function readPublishedPulse(env,user){
 const prefix='pulse/'+encodeURIComponent(user)+'/'
 const {objects}=await env.BUCKET.list({prefix})
 const months={}
 const files=objects.filter(o=>/^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)20\d\d\.json$/.test(o.key.slice(prefix.length)))
 const batch=env.BUCKET.getMany?await env.BUCKET.getMany(files.map(o=>o.key)):null
 for(const {key} of files){
  const doc=await (batch?batch.get(key):await env.BUCKET.get(key))?.json()
  const month=key.slice(prefix.length,-5)
  if(doc?.model!=='pulse-2' || doc.month!==month)continue
  const entries=Object.entries(doc.signals||{}).filter(([ticker,row])=>
    /^[A-Z0-9&._-]+$/.test(ticker) && ['Add','Hold','Exit'].includes(row?.status) &&
    ['A','B','C','X','Y','Z'].includes(row.letter) && typeof row.green==='boolean')
  if(entries.length)months[month]=Object.fromEntries(entries.map(([ticker,r])=>[ticker,{status:r.status}]))
 }
 return months
}
