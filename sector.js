const sectors=['Consumption','Industrials','Healthcare, Pharma & Chemicals','IT & Technology','Financials']
const routes=['consumption','industrials','healthcare','technology','financials']
const twoWheeler=s=>/^(TVSMOTOR|BAJAJAUTO|HEROMOTOCORP|HEROMOTOCO|ATHERENERGY|ATHERENERG|ATHER|EICHERMOT|EICHERMOTORS|OLAEC|OLAELEC|OLAELECTRIC)/.test(normalize(s))
const focusBike=r=>[r.name,r.ticker].some(k=>/^(TVSMOTOR|BAJAJAUTO|HEROMOTOCORP|HEROMOTOCO|ATHERENERGY|ATHERENERG|ATHER$)/.test(k))
function rankFields(raw){
 const out={},w=raw.weekly
 if(Number.isInteger(raw.businessRank)&&raw.businessRank>=0&&raw.businessRank<=610)out.businessRank=raw.businessRank
 if(['Small','Mid','Large'].includes(raw.quarterCap))out.quarterCap=raw.quarterCap
 if(w&&['S1','S2','S3','S4'].includes(w.stage)&&Number.isInteger(w.weeks)&&w.weeks>=0&&
  typeof w.checked==='string'&&/^(?:[0-9]{4}-[0-9]{2}-[0-9]{2}|[0-9]{1,2} [A-Za-z]{3} [0-9]{4})$/.test(w.checked)&&Number.isFinite(Date.parse(w.checked))){
  out.weekly={stage:w.stage,weeks:w.weeks,checked:w.checked}
 }
 return out
}
function summary(raw,key='',stamp=0){
 if(raw.format==='TTI-V1')return summaryV1(raw,key,stamp)
 const v=prepare(raw,key),x=calc(v),ticker=normalize(v.research.ticker),bike=twoWheeler(ticker)||twoWheeler(v.company),s=normalize(raw.sector)
 const sector=bike||/CONSUMPTION|CONSUMER|AUTOMOBILE|TWOWHEELER/.test(s)?0:/INDUSTRIAL/.test(s)?1:/HEALTH|PHARMA|CHEMICAL/.test(s)?2:/^IT|TECHNOLOGY/.test(s)?3:/FINANC|BANK|INSURANCE|NBFC|LENDING|BROKER/.test(s)||profiles[v.sector]?4:-1
 const name=normalize(v.company).replace(/(LIMITED|LTD)$/,'')
 const [id,bucket]=infer({ticker,name,bike,sector,market:v.sector},raw.bucket)
 const matched=v.sector!=='Consumption'?calc({...v,sector:'Consumption'}):x
 const plugs=machineView(x)
 return {...rankFields(raw),symbol:v.research.ticker,exchange:v.research.exchange,tradingViewSymbol:v.research.tradingViewSymbol,bseOnly:v.research.bseOnly,plugCount:plugs.rated?plugs.rows.filter(r=>plugGroup[r.s]==="Live").length:null,plugCoverage:plugs.count?100*plugs.rated/plugs.count:0,common:[matched.now.value,matched.now.coverage,matched.next.value,matched.next.coverage],name,company:v.company,ticker,sector:id,bucket,bike,date:v.date,key:key||ticker||name,stamp,verdict:x.verdict,complete:v.complete,score:[x.now.value,x.quality.value,x.next.value,x.rated?x.net:null],coverage:[x.now.coverage,x.quality.coverage,x.next.coverage,x.count?100*x.rated/x.count:0],live:x.live,adverse:x.bad,base:x.returns[1],market:v.sector}
}
function dedupe(all){
 const names=new Set(),symbols=new Set()
 return all.sort((a,b)=>b.date.localeCompare(a.date)||b.stamp-a.stamp).filter(r=>{
 if(names.has(r.name)||r.ticker&&symbols.has(r.ticker))return false
 names.add(r.name);if(r.ticker)symbols.add(r.ticker);return true})
}
function ranking(all,sector,by=0,only=false){
 if(by===4){
  const rows=dedupe([...all]).filter(r=>r.sector===sector&&(!only||r.bike&&(only!=='four'||focusBike(r)))).map(r=>{
   const overall=(!r.pending||r.rankOnly)&&Number.isFinite(r.businessRank)?r.businessRank:null
   return {...r,score:[...r.score.slice(0,4),overall]}
  })
  const compare=(a,b)=>(b.score[4]??-1)-(a.score[4]??-1)||(b.score[1]??0)-(a.score[1]??0)||(b.score[0]??0)-(a.score[0]??0)||(b.score[3]??0)-(a.score[3]??0)
  rows.sort((a,b)=>compare(a,b)||a.company.localeCompare(b.company))
  let rank=0
  return rows.map((r,i)=>{if(!i||compare(r,rows[i-1]))rank=i+1
   return {...r,rank:r.score[4]===null?null:rank}})
 }
 const val=r=>r.score[by]===null?-Infinity:Number(r.score[by].toFixed(2))
 let rank=0
 return dedupe([...all]).filter(r=>r.sector===sector&&(!only||r.bike&&(only!=='four'||focusBike(r)))).sort((a,b)=>val(b)-val(a)||b.coverage[by]-a.coverage[by]||a.company.localeCompare(b.company)).map((r,i,arr)=>{
 if(!i||val(r)!==val(arr[i-1])||r.coverage[by]!==arr[i-1].coverage[by])rank=i+1
 return {...r,rank:r.score[by]===null?null:rank}
 })
}
const buckets=[
 ['Auto · Two-wheelers','Auto · Passenger vehicles','Auto · Commercial vehicles','Auto components','Jewellery','FMCG','Retail & fashion','Consumer durables','Food service','Travel & hotels','Paints & home improvement'],
 ['Capital goods','Electrical equipment','Power & energy','Defence','Aerospace','Precision engineering','Logistics','Marine & shipbuilding','Infrastructure','Metals & materials','Refractories & industrial consumables'],
 ['Hospitals','Diagnostics','Pharmaceuticals','CDMO & CRAMS','Medical devices','Specialty chemicals','Agrochemicals','Other chemicals'],
 ['IT services','Engineering R&D','Software & SaaS','Digital platforms','Electronics & EMS','Telecom & networks','Exchanges'],
 ['Banks','NBFCs','Housing finance','Microfinance','Life insurance','General insurance','Asset management','Exchanges','Depositories','Brokers','Payments & fintech']]
const known=[
 [0,4,'TITAN|KALYANKJIL|KALYANJEWELLERS|SENCO|THANGAMAYIL|PNGGADGIL|PNGJL|SKYGOLD|MOTISONS|JEWELL|JEWELRY'],
 [0,5,'HINDUNILVR|HINDUSTANUNILEVER|NESTLE|MARICO|BRITANNIA|TATACONSUM|DABUR|GODREJCP|GODREJCONSUMER|COLPAL|COLGATE|PATANJALI|^ITC$|EMAMI|VBL|VARUNBEVERAGES|HUL$'],
 [0,1,'MARUTI|HYUNDAI|MAHINDRAANDMAHINDRA|^MM$'],[0,2,'SMLISUZU|SMLMAHINDRA|ASHOKLEY'],[0,3,'CRAFTSMAN|LUMAX|UNOMINDA|MOTHERSON|BOSCH'],[0,6,'TRENT|AVENUESUPERMART|DMART|V2RETAIL|SHOPERSTOP'],[0,7,'VOLTAS|BLUESTAR|DIXONCONSUMER'],[0,8,'JUBLFOOD|JUBILANTFOOD|DEVYANI'],[0,9,'HOTELS|INDHOTEL|EIH$'],[0,10,'PAINTS'],
 [1,0,'MACPOWER|CUMMINS|ACEINTEGRATEDMACHINERY'],[1,1,'POLYCAB|KEIIND|^KEI$|APARIND|GVT|GETD|TDPOWER|TDPOWERSYS'],[1,3,'DATAPATT|ZEN$|ZENTECH|KRISHNADEF|ASTRAMICRO|DEFENCE'],[1,4,'AEROSPACE|AZADENGINEERING'],[1,6,'LOGISTICS|AEGISLOG'],[1,7,'KMEW|SHIPBUILD|KNOWLEDGEMARINE'],
 [2,0,'HOSPITAL|APOLLOHOSP'],[2,1,'DIAGNOST|LALPATH|METROPOLIS|VIJAYA'],[2,2,'PHARMA|CIPLA|LAURUS|DRREDDY|GLENMARK|AUROBINDO'],[2,3,'SYNGENE'],[2,5,'NAVINFLUOR|FINEOTEX|SRF$'],[3,0,'^TCS$|TATACONSULTANCY|INFOSYS|^INFY$|COFORGE|WIPRO|HCLTECH'],[3,1,'ASMTECH|ASMTEC|TATAELXSI|LTTS'],[3,4,'KAYNES|DIXONTECH'],[4,0,'BANK|^SBIN$'],[4,7,'^NSE$|^BSE$|^MCX$|STOCKEXCHANGE|COMMODITYEXCHANGE'],[4,8,'DEPOSITORY|^CDSL$|^NSDL$']]
const bucketLabel=s=>str(s).replace(/\s+/g,' ').slice(0,50)
// Keep old bucket indices stable for saved core lists.
function technologyExchange(ticker){
 return ['NSE','MCX','BSE'].includes(normalize(ticker||''))
}
function exchangeGrouping(report){
 return technologyExchange(report.ticker||report.research?.ticker)?{...report,sector:sectors[3],bucket:'Exchanges'}:report
}
function infer(r,provided){
 if(technologyExchange(r.ticker))return [3,'Exchanges']
 if(r.bike)return [0,buckets[0][0]]
 const label=bucketLabel(provided)
 if(label&&normalize(label)==="EXCHANGES")return [4,"Exchanges"]
 if(label)for(let i=0;i<5;i++){const name=buckets[i].find(b=>normalize(b)===normalize(label));if(name)return [i,name]}
 const fin=buckets[4].find(b=>normalize(b)===normalize(r.market)||b==='NBFCs'&&r.market==='NBFC')
 if(fin)return [4,fin]
 const match=known.find(([i,j,pattern])=>[r.ticker,r.name].some(v=>new RegExp(pattern).test(v)))
 return match?[match[0],buckets[match[0]][match[1]]]:[r.sector,'Needs a bucket']
}
function isAutoComponent(label){return normalize(label)==='AUTOCOMPONENTS'}
function assignBucket(r,custom){
 if(technologyExchange(r.ticker||r.symbol))return {...r,sector:3,market:sectors[3],bucket:'Exchanges'}
 const choice=[r.ticker,r.name,r.key].filter(Boolean).map(k=>custom[normalize(k)]).find(v=>v?.label)
 if(choice){r.sector=choice.id;r.bucket=choice.label;r.manual=true}
 if(['ICICIBANK','FEDERALBNK'].includes(r.ticker)){r.sector=4;r.bucket='Private Sector Banking'}
 if(isAutoComponent(r.bucket)){r.sector=0;r.bucket=buckets[0][3]}
 if(normalize(r.ticker||r.symbol)==="SOLARINDS"){r.sector=1;r.bucket="Defence";r.market=sectors[1]}
 if(normalize(r.ticker||r.symbol)==='RPEL'){r.sector=1;r.bucket='Refractories & industrial consumables';r.market=sectors[1]}
 return r
}

function excluded(v){return /^(IEX|INDIANENERGYEXCHANGE)(LTD|LIMITED)?$/.test(normalize(v||''))}
function coreView(all,core,prefs){
 all=all.filter(r=>!excluded(r.ticker))
 core=core?.filter(r=>!excluded(r[0]))
 if(!core?.length)return dedupe(all)
 const saved=new Map(dedupe(all).map(r=>[r.ticker,r]))
 const extras=[...saved.values()].filter(r=>(r.format==='TTI-V1'||['HEROMOTOCO','ATHERENERG'].includes(r.ticker))&&!core.some(([symbol])=>normalize(symbol)===r.ticker))
 return extras.concat(core.map(([symbol,company,code])=>{
 const ticker=normalize(symbol),sector=+code[0],sub=code.slice(1)
 const bucket=({Wires:'Cables & wires',Services:'Capital market services',Music:'Music rights',Tyres:'Tyres',Beverages:'Beverages'})[sub]||buckets[sector][parseInt(sub,16)]
 const row=saved.get(ticker)||{pending:true,company,ticker,name:normalize(company),key:ticker,date:'',market:sectors[sector],score:Array(4).fill(null),coverage:Array(4).fill(0),common:[null,0,null,0],base:null,verdict:'Pending'}
 if(row.format==='TTI-V1')return assignBucket(row,prefs.assignments)
 return assignBucket({...row,symbol:row.symbol||symbol,sector,bucket,bike:bucket===buckets[0][0]},prefs.assignments)
 }))
}

// Q2 FY 2027. AMFI six-month average full market cap ranks, 30 June 2026.
// https://portal.amfiindia.com/spages/AverageMarketCapitalization30Jun2026.pdf
const amfiJune2026={"BSE":74,"MCX":157,"ACE":539,"FINEORG":459,"CRAFTSMAN":354,"LALPATHLAB":309,"FIEMIND":734,"KRISHANA":916,"PERSISTENT":129,"ICICIBANK":5,"DIVISLAB":50,"EICHERMOT":43,"KOTAKBANK":16,"UNOMINDA":166,"NAVINFLUOR":251,"APOLLOHOSP":97,"MM":14,"FEDERALBNK":150,"TVSMOTOR":49,"LAURUSLABS":171,"LUMAXTECH":525,"RACLGEAR":1289,"JASH":1050,"NEULANDLAB":356,"POWERINDIA":85,"SYRMA":370,"TIPSMUSIC":651,"COFORGE":200,"ACUTAAS":347,"SUNPHARMA":13,"CHOLAFIN":70,"GMMPFAUDLR":848,"GUFICBIO":959,"HAL":29,"NH":235,"PIDILITIND":57,"SBCL":960,"TITAN":18,"DATAPATTNS":351,"SAREGAMA":667,"SOLARINDS":73}
function applyWeekly(rows,weekly,prefs){
 const byTicker=new Map(rows.map(r=>[normalize(r.ticker||r.symbol),r]))
 for(const entry of Object.values(weekly||{})){
  const {symbol,company,sector,bucket,stage,weeks,checked,exchange}=entry
  const ticker=normalize(symbol)
  if(excluded(ticker))continue
  let row=byTicker.get(ticker)
  if(!row){
   row=assignBucket({pending:true,company,symbol,exchange,ticker,sector,bucket,bike:twoWheeler(symbol),name:normalize(company),key:ticker,date:'',market:sectors[sector],score:Array(4).fill(null),coverage:Array(4).fill(0),common:[null,0,null,0],base:null,verdict:'Pending'},prefs.assignments)
   rows.push(row)
   byTicker.set(ticker,row)
  }
  if(ticker==="NSE"&&entry.manualNSE){row.quarterCap="Large";row.capStatus="Manual";row.manualStage=entry.overrideDate===checked}
  if(!row.weekly||Date.parse(row.weekly.checked)<=Date.parse(checked))row.weekly={...row.weekly,stage,weeks,checked}
 }
 for(const row of rows){
  const rank=amfiJune2026[normalize(row.ticker||row.symbol)]
  if(row.ticker==="NSE" && row.weekly && !row.quarterCap)row.capStatus="AMFI pending"
  if(row.weekly && !row.quarterCap && Number.isInteger(rank)){
   row.quarterCap=rank<=100?'Large':rank<=250?'Mid':'Small'
  }
 }
 return rows
}
function attachRanks(rows,reports){
 for(const r of rows){
  const rec=reports?.[r.ticker]
  if(!rec||r.format==='TTI-V1')continue
  r.rankOnly=true
  r.businessRank=buildBusiness(rec.choices,rec.reasons).total
  r.score=[null,null,null,null]
  r.pending=true
 }
 return rows
}
