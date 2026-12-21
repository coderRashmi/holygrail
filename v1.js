const standard='TTI-V1',frozen=['TVSMOTOR','EICHERMOT','BAJAJAUTO']
const vTemplate={format:standard,period:'Q2 FY 2027',company:'',ticker:'',sector:'',bucket:'',date:'YYYY-MM-DD',metrics:'',scope:'',quarterCap:'',weekly:{stage:'',weeks:null,trend:'',checked:'YYYY-MM-DD'},sources:{a:['Annual report',''],q:['Quarterly results',''],c:['Call transcript',''],p:['TradingView',''],d:['Screener','']},machine:pilotNames.map(()=>[null,'','']),cylinders:pilotCylinder.map(()=>[null,null,'','','']),plugs:Object.fromEntries(machineMap.map(([c])=>[c,null])),business:businessRubric.map(()=>[null,'']),note:''}
function validateV1(v,query,upgrade=false){
 if(v?.ticker)v=exchangeGrouping(v)
 const check=(ok,label)=>{if(!ok)throw Error('TTI-V1 requires '+label)}
 check(v?.format===standard&&/^Q[1-4] FY \d{4}$/.test(v.period)&&sparkIndex(v.period)>=sparkIndex(vTemplate.period)&&((v.period===vTemplate.period&&v.approved===undefined)||v.approved===true)&&Object.keys(v).every(k=>k==='approved'||Object.hasOwn(vTemplate,k)),'the approved full quarterly template only. Request assessment_guide.')
 const key=normalize(v.ticker)
 if(v.bucket==='Private Sector Banking')check(Object.values(v.plugs||{}).every(Boolean),'21 explicit banking verdicts')
 check(!excluded(key)&&key&&key===normalize(query)&&/^[A-Z0-9&._-]+$/.test(v.ticker)&&((upgrade&&frozen.includes(key)&&normalize(v.company)===normalize(pilotReports[key].name))||(!frozen.includes(key)&&!['TVSMOTORCOMPANY','EICHERMOTORS'].includes(key)&&!frozen.includes(normalize(v.company).replace(/(LIMITED|LTD)$/,'')))),'a matching ticker and reference identity')
 check(/^[^<>&]{1,90}$/.test(str(v.company).replaceAll('&','and'))&&str(v.scope)&&!/[<>]/.test(v.scope)&&str(v.bucket)&&sectors.includes(v.sector),'company, scope, sector and bucket')
 const fy=Number(v.period.slice(-4)),quarter=Number(v.period[1])
 check(v.date>=new Date(Date.UTC(fy-1,3+quarter*3,0)).toISOString().slice(0,10),'a completed reporting quarter')
 const w=v.weekly
 check(rankFields(v).weekly&&rankFields(v).quarterCap&&/^\d{4}-\d\d-\d\d$/.test(v.date)&&Number.isFinite(Date.parse(v.date))&&['Uptrend','Consolidation','Downtrend'].includes(w.trend),'a dated weekly reading, primary trend and cap')
 for(const id of Object.keys(vTemplate.sources))check(v.sources?.[id],id+' source')
 for(const [id,s] of Object.entries(v.sources))check(/^[a-z]$/.test(id)&&Array.isArray(s)&&str(s[0])&&/^https:\/\//.test(str(s[1])),'labelled HTTPS sources')
 const evidence=(t,ids)=>str(t)&&[3,4].includes(t.split('|').length)&&t.split('|').every(b=>b.trim().length>=8)&&str(ids)&&[...ids].every(id=>Object.hasOwn(v.sources,id))
 const rate=n=>Number.isInteger(n)&&n>=0&&n<=5
 check(v.machine?.length===7&&v.machine.every(([n,t,i])=>rate(n)&&evidence(t,i)),'seven rated MACHINE dimensions with evidence')
 check(v.cylinders?.length===4&&v.cylinders.every(([n,m,t,u,i],index)=>(rate(n)&&rate(m))&&evidence(t,i)&&evidence(u,i)),'four existing and new trigger pairs')
 if(v.bucket!=='Private Sector Banking'){
  const [a,b]=v.cylinders[3]
  check((a===5)===(b===5),'full credit on both sides only for zero or immaterial funded borrowing')
  check(v.debtReview&&debtPair(v.debtReview).every((x,i)=>x===v.cylinders[3][i]),'matching debt evidence')
 }
 check(Object.keys(v.plugs||{}).length===21&&machineMap.every(([code])=>{
  const item=v.plugs[code]
  return Array.isArray(item)&&plugNames.includes(item[0])&&evidence(item[1],item[2])&&/\d/.test(item[1])
 }),'21 unique MACHINE codes with a single status and supporting evidence')
 check(v.business?.length===23&&v.business.every(([choice,why],i)=>Number.isInteger(choice)&&businessRubric[i][2][choice-1]&&str(why).length>=12),'all 23 rubric selections and reasons')
 check(v.business[18][0]===stageNumberV1(w.stage)&&businessRubric[15][2][v.business[15][0]-1][0]===w.trend,'matching stage and long-term trend')
 return {...v,sector:isAutoComponent(v.bucket)?sectors[0]:v.sector,remote:true,lookup:query,research:{ticker:v.ticker}}
}
function stageNumberV1(s){return Number(s.slice(1))}
function cylinderScore(rows){
 const active=rows.filter(([a])=>a!==null).length
 return rows.reduce((n,[a,b])=>a===null?n:n+3*a+2*b,0)*4/(10*active)
}
function verdict(s){return ['Both','Upcoming','Emerging'].includes(s)?'Watch':['Inactive','Expired','Unverified'].includes(s)?'Neutral':s}
function statsV1(v){
 const score=v.machine.reduce((n,[rating],i)=>n+rating*pilotWeights[i],0)/50
 const engine=cylinderScore(v.cylinders)
 const counts=plugNames.map(status=>Object.values(v.plugs).filter(p=>verdict(p?.[0])===status).length)
 const total=v.business.reduce((n,[choice],i)=>n+businessRubric[i][2][choice-1][1],0)
 return {machine:score,four:engine,counts,total}
}
function summaryV1(v,key,stamp){
 v=exchangeGrouping(v)
 const {machine,four,counts,total}=statsV1(v),ticker=normalize(v.ticker)
 return {metrics:v.metrics,format:standard,company:v.company,name:normalize(v.company),ticker,key:key||ticker,symbol:v.ticker,stamp,date:v.date,sector:isAutoComponent(v.bucket)?0:sectors.indexOf(v.sector),bucket:v.bucket,bike:twoWheeler(ticker),score:[four,machine,null,counts[0]],businessRank:total,weekly:v.weekly,quarterCap:v.quarterCap,counts,complete:true}
}

// The same balance-sheet test applies across non-bank sectors.
function debtPair({basis,start,end,outlook}){
 if(basis==='immaterial')return [5,5]
 if(!Number.isInteger(outlook)||outlook<0||outlook>4)throw Error('Check outlook')
 if(basis==='limited')return [0,outlook]
 if(!['gross','net','reported'].includes(basis)||![start,end].every(Number.isFinite)||start<0||end<=0)throw Error('Check debt comparison')
 const delta=start?Math.round((end-start)*1e6/start)/1e4:Infinity
 if(delta>=15)return [0,0]
 return [delta<=-15?4:delta<=-5?3:delta<5?2:1,outlook]
}
