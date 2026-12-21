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
