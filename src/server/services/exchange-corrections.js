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
