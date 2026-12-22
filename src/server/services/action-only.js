const actionPrefix=user=>'action-only/'+encodeURIComponent(user)+'/Q2FY2027/'
async function readActions(env,user){
 const prefix=actionPrefix(user),out={}
 let cursor
 do{
  const pg=await env.BUCKET.list({prefix,cursor})
  const width=env.BUCKET.getMany?20:6
  for(let i=0;i<pg.objects.length;i+=width){
   const group=pg.objects.slice(i,i+width)
   const preloaded=env.BUCKET.getMany?await env.BUCKET.getMany(group.map(o=>o.key)):null
   await Promise.all(group.map(async o=>{
    const obj=preloaded?preloaded.get(o.key):await env.BUCKET.get(o.key)
    if(!obj)return
    const rec=await obj.json()
    out[rec.ticker]=sparkSummary(rec,rec.ticker)
   }))
  }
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
