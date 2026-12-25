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
