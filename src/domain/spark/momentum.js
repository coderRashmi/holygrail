// Single projection for saved V1 reports, frozen references and older assessments.
function reviewModel(v){
 if(v.format===standard)return v
 const key=pilotKey(v)
 if(!key)return null
 const r=pilotReports[key],extra=v.sparkSupplement
 return extra?{...r,plugs:{...r.plugs,...extra.plugs},sources:{...r.sources,...extra.sources}}:r
}
function sparkSnapshot(v){
 const key=pilotKey(v), modern=v.format===standard
 const report=reviewModel(v)
 const legacy=report||v.actionOnly?null:machineView(calc(prepare(v,v.company))).rows
 const sources=report?{s:['Standalone','https://www.screener.in/company/'+report.symbol+'/'],d:['Group financials','https://www.screener.in/company/'+report.symbol+'/consolidated/'],b:['Dispatches','https://www.bajajauto.com/report/bajaj-report-2026.html'],...report.sources}:v.actionReview?.sources||{}
 const rows=machineMap.map(([code,title],i)=>{
  const item=report?.plugs?.[code]||v.actionReview?.plugs?.[code], old=legacy?.[i]
  const status=item?verdict(item[0]):plugGroup[old?.s]
  return {code,title,status:!status||status==='Unverified'?'Not Assessed':status,
   meaning:['action-v2','m-v1','c-v1','h-v1','i-v1','n-v1'].includes(item?.[3]?.framework)?actionDefinitions[code]:report?.bucket==='Private Sector Banking'?bankMeaning[i]:plugMeaning[i],
   proof:item?.[1]||old?.e||'',severity:item?.[3]?.severity||(/Strongly|Severely/.test(old?.s)?old.s:''),impact:item?.[3]?.impact||'',
   links:[...new Set(item?.[2]||'')].map(id=>sources[id]).filter(Boolean)}
 })
 const counts=plugNames.slice(0,3).map(s=>rows.filter(r=>r.status===s).length)
 return {company:v.company,date:v.actionReview?.plugs?.A1?.[3]?.reviewed||report?.plugs?.A1?.[3]?.reviewed||v.sparkReviewedAt?.slice(0,10)||v.date,period:v.period||v.actionReview?.period||v.quarter?.period||(key?'Q2 FY 2027':''),counts,rows}
}
function sparkSummary(v,key){
 const {date,period,counts,rows}=sparkSnapshot(v)
 return {key,date,period,counts,statuses:Object.fromEntries(rows.map(r=>[r.code,r.status])),criticalRisk:v.criticalRisk===true||rows.some(r=>r.status==='Adverse'&&r.severity==='Critical'),...(v.actionOnly?{actionOnly:true}:{}),neutral:rows.filter(r=>r.status==='Neutral').length}
}
function sparkIndex(period){
 const fy=/^Q([1-4]) FY (\d{4})$/.exec(period)
 if(fy)return 4*Number(fy[2])+Number(fy[1])
 if(/^\d{4}-(03|06|09|12)-\d\d$/.test(period))return 4*Number(period.slice(0,4))+Number(period.slice(5,7))/3+3
 return null
}
function attachActionOnly(rows,actions){
 for(const r of rows)if(!r.spark&&actions?.[r.ticker])r.spark=actions[r.ticker]
 return rows
}
