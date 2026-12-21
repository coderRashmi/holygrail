// Preserve exchange identifiers separately from the normalized lookup keys.
function nseListingSymbol(value){
 return /^(?:(?:BSE|BSC|NSE)[.:])?NSE(?:\.BO)?$/i.test(String(value||'').trim())
}
function chartSymbol(row){
 const raw=String(row.tradingViewSymbol||row.symbol||row.ticker||'').trim().toUpperCase()
 if(nseListingSymbol(row.ticker)||nseListingSymbol(raw))return 'BSE:NSE'
 const code=raw.replace(/^(NSE|BSE):/,'').replace(/\.(NS|BO)$/,'')
 if(code==='ASMTEC')return 'BSE:ASMTEC'
 const aliases={BAJAJAUTO:'BAJAJ_AUTO',GVTD:'GVT&D',MM:'M&M',MMFIN:'M&MFIN',ELANTAS:'ELANTAS',500123:'ELANTAS',BSE:'BSE'}
 const market=/^(NSE|BSE):/.test(raw)?raw.split(':')[0]:/\.BO$/.test(raw)||row.bseOnly||String(row.exchange).toUpperCase()==='BSE'||/^\d{6}$/.test(code)?'BSE':'NSE'
 const symbol=Object.hasOwn(aliases,normalize(code))?aliases[normalize(code)]:code.replace(/-/g,'_')
 return /^[A-Z0-9_&.]+$/.test(symbol)?market+':'+symbol:''
}
function chartURL(row){
 const symbol=chartSymbol(row)
 return symbol?'https://www.tradingview.com/chart/?symbol='+encodeURIComponent(symbol):''
}
// Dated three-company pilot. The saved reports and other company views remain intact.
const pilotReports={
 TVSMOTOR:{
 symbol:'TVSMOTOR',name:'TVS Motor',scope:'Standalone operations · consolidated borrowings',
 sources:{o:['October sales','https://www.tvsmotor.com/media/press-release/tvs-motor-company-registers-29-percent-sales-growth-october-2026'],q:['Q2 results','https://www.tvsmotor.com/media/press-release/tvs-motor-achieves-highest-ever-revenue-with-44-growth-in-q2'],v:['Sales release','https://www.tvsmotor.com/media/press-release/tvs-motor-company-q2-sales-grow-by-27-percent'],p:['NSE prices','https://www.eoddata.com/stockquote/NSE/TVSMOTOR.htm']},
 facts:{
 ev:'Q2 electric vehicle volumes rose 133% YoY.',units:'Q2 sales rose from 15.07 to 19.19 lakh vehicles.',growth:'Vehicle volumes grew 27% YoY.',export:'International volumes rose 35% in Q2.',reach:'Overseas growth exceeded total volume growth by 8 percentage points.',oct:'October international volumes rose 51% YoY.',rev:'Q2 revenue rose 44% to ₹17,103 Cr.',op:'EBITDA rose 47% to ₹2,219 Cr.',margin:'EBITDA margin rose from 12.7% to 13.0%.',spread:'EBITDA grew 3 percentage points faster than sales.',mix:'Revenue per reported vehicle rose about 13%, including non-vehicle sales.',roce:'Standalone ROCE rose from 17% in FY21 to 38% in FY26.',pat:'Standalone profit rose from ₹612 Cr to ₹3,615 Cr over FY21–26.',cash:'The cash cycle shortened from −50 to −56 days in FY26.',debt:'Group borrowings rose from ₹32,791 Cr in March to ₹39,453 Cr in September.',cost:'Q2 standalone interest rose from ₹47 Cr to ₹124 Cr.',scope:'Separate finance subsidiary funding from manufacturing debt.',profit:'First-half profit rose 52% YoY.'},
 machine:[
 [4,'ev growth export','qv'],[3,'The close rose from ₹4,390 to ₹4,475.|Volume fell from 14.4 lakh to 7.46 lakh shares.|The 1.94% gain had weaker volume support.','p'],
 [4,'export reach|Check whether market share rose alongside shipments.','v'],
 [5,'roce pat|The consolidated return also reflects the finance business.','s'],
 [4,'margin cash spread','sq'],[4,'ev export oct','qvo'],[4,'units profit|Guidance delivery still needs a target comparison.','qv']],
 cylinders:[
 [5,4,'rev units mix','ev export|Watch whether overseas demand sustains the faster growth.','qv'],
 [4,3,'op spread margin','growth|More units could spread plant costs further.|Check utilisation before assuming more savings.','qv'],
 [4,3,'margin mix|Pricing and model mix are not separately quantified.','ev|The saved review models a 13–14% margin.|Check EV contribution before relying on that range.','qs'],
 [1,0,'debt cost scope','No dated repayment target in the review.|Check net automotive debt after the next filing.|Look for lower interest expense before awarding credit.','ds']],
 plugs:{
 M2:['Live','ev growth|EV demand grew faster than the overall range.','qv'],
 A2:['Live','units growth|Check retail registrations against dispatches.','v'],
 C3:['Live','export reach|Check dealer sales before projecting further gains.','v'],
 H1:['Live','roce pat|Confirm returns on the next round of investment.','s'],
 I2:['Live','cash|The cycle improved by six days.|Confirm the benefit in operating cash flow.','s'],
 N2:['Live','export oct|Watch whether international growth persists in Q3.','vo'],
 E2:['Live','rev op spread','q'],E3:['Live','units rev profit','qv'],
 A1:['Watch','The share closed at ₹4,475 on 15 December.|Volume was 7.46 lakh shares, down from 14.4 lakh.|Look for stronger participation before confirming leadership.','p'],
 A3:['Watch','growth export|Confirm pricing power with market share and peer margins.','v'],
 H2:['Watch','ev|EV sales suggest progress on product investment.|Check returns attributable to development spending.','q'],
 N1:['Watch','mix margin|Confirm the premium model share before attributing gains to mix.','qs'],
 N3:['Watch','ev units|Check EV sales through existing dealers before crediting distribution.','qv']}
 },
 BAJAJAUTO:{
 symbol:'BAJAJ-AUTO',name:'Bajaj Auto',scope:'Standalone operations · consolidated borrowings',
 sources:{p:['Price history','https://in.investing.com/equities/bajaj-auto-historical-data'],q:['27 Oct call','https://legacy.bajajauto.com/-/media/images/bajajauto/media-kit/press-release/financial-quarterly/2026-2027/bajaj-auto-earnings-call-q2-fy27.pdf'],v:['Brazil plant','https://legacy.bajajauto.com/corporate/media-centre/press-releases/KTM-opens-Manaus-plant-with-capacity-for-20000-motorcycles-a-year']},
 facts:{export:'Quarterly exports rose from 6 lakh to 7.5 lakh units.',share:'Two-wheeler export share rose from 44% to 48%.',cng:'Management reported nearly 90% share in CNG passenger three-wheelers.',ev:'Management described Chetak profitability as double-digit.',penetration:'Management cited 25% electric scooter penetration.',stores:'Shared dealerships contributed over 15% of KTM and Triumph volumes.',brazil:'The KTM plant in Manaus, Brazil, opened in October.',capacity:'The site can produce 20,000 motorcycles a year.',rev:'Standalone sales rose 34% to ₹20,003 Cr.',op:'Operating profit rose from ₹3,052 Cr to ₹4,171 Cr.',margin:'Operating margin rose from 20.45% to 20.85%.',ktm:'KTM reported positive first-half EBITDA of €38 million.',debt:'Consolidated borrowings rose from ₹22,713 Cr in March to ₹26,401 Cr in September.',cost:'Standalone quarterly interest fell from ₹14 Cr to ₹8 Cr.',risk:'The group figure includes lending and acquisition exposure.',cash:'FY26 operating cash flow was ₹2,597 Cr against ₹10,574 Cr profit.',roce:'FY26 group ROCE held near 28%.',assets:'FY26 assets rose 42% against 23% sales growth.',sales:'April–November dispatches rose 19.5%.',nov:'November dispatches were flat YoY.'},
 machine:[
 [4,'penetration export share','q'],[3,'The close rose from ₹10,633 to ₹10,763.|Volume eased from 5.83 lakh to 5.51 lakh shares.|The 1.22% gain came on 5.5% lower volume.','p'],[5,'share cng stores','q'],[4,'roce assets|Asset growth makes sustaining returns harder.','d'],[3,'margin cash risk','sd'],[4,'brazil capacity stores','qv'],[4,'ktm sales nov','qb']],
 cylinders:[
 [5,4,'rev export share','brazil capacity|Track output and retail sales in Brazil.','sqv'],
 [4,3,'op rev|Operating profit grew 36.7%, ahead of revenue.','capacity|Ramp-up could spread fixed costs over more units.|Compare output with installed capacity.','sv'],
 [4,3,'margin op cost','ev ktm|Check whether the recovery lifts consolidated margins.','sq'],
 [2,0,'debt cost risk','cash|No quantified group repayment plan in this review.|Check cash available after lending and investment.','ds']],
 plugs:{
 M1:['Watch','The October call discussed regulation favouring lithium vehicles.|penetration|Confirm the effect in new registrations.','q'],
 M2:['Live','ev penetration|Management reported a positive contribution to margins.','q'],
 M3:['Watch','Management sees a shift towards lithium vehicles.|penetration|Check whether organised brands gain share.','q'],
 A1:['Adverse','Shares closed at ₹10,763 on 15 December.|Volume eased 5.5% despite a 1.22% gain.|The saved review flags weak confirmation below the yearly high.','p'],
 A2:['Live','sales nov|Check December for a recovery in momentum.','b'],
 A3:['Live','cng share|Strong positions in two markets support dealer reach.','q'],
 C1:['Live','share export|The share gain was four percentage points.','q'],
 C3:['Live','penetration ev|Further adoption could expand the addressable market.','q'],
 H1:['Live','roce|FY26 operating profit reached ₹13,097 Cr from ₹9,555 Cr.|Check returns after consolidation changes.','d'],
 H2:['Watch','The Pulsar range was refreshed in October.|nov|Check incremental sales from the new models.','q'],
 H3:['Adverse','assets|Asset turnover fell from 1.09 to 0.96.|Group consolidation affects the comparison.','d'],
 I1:['Adverse','debt cost risk','ds'],I2:['Adverse','cash|Operating cash covered roughly 25% of profit.|Cash flow recovered but conversion remained weak.','d'],
 N1:['Watch','stores|Management reported faster growth in premium niches.|Confirm the change in premium revenue share.','q'],
 N2:['Live','export share|Export volumes rose 25% over the comparison period.','q'],
 N3:['Live','stores|Two premium brands now share distribution.|Track sales per outlet to test productivity.','q'],
 E1:['Live','brazil capacity|Actual production will show how quickly it ramps.','v'],
 E2:['Live','rev op margin','s'],E3:['Watch','ktm|Recovery is visible in operating earnings.|Check delivery against the next turnaround milestone.','q']}
 },
 EICHERMOT:{
 symbol:'EICHERMOT',name:'Eicher Motors',scope:'Consolidated results · Royal Enfield volumes',
 sources:{p:['NSE prices','https://eoddata.com/stockquote/NSE/EICHERMOT.htm'],q:['Q2 results','https://www.eicher.in/content/dam/eicher-motors/investor/media/press-release/eicher-motors-delivers-best-ever-quarter-with-highest-ever-revenue-and-ebitda.pdf'],v:['FY26 report','https://nsearchives.nseindia.in/annual_reports/AR_30000_EICHERMOT_2025_2026_A_15831005_25072026150306.pdf']},
 facts:{units:'Royal Enfield sold 3,76,722 motorcycles in Q2, up 15%.',growth:'FY26 motorcycle volumes rose 22% to 12.3 lakh.',rev:'Q2 group revenue rose 20% to ₹7,422 Cr.',op:'Q2 operating profit grew 16.4% to ₹1,760 Cr.',margin:'Operating margin fell from 24.5% to 23.7%.',profit:'H1 profit rose from ₹2,575 Cr to ₹3,036 Cr.',roce:'The saved FY26 review reports ROCE of 30.5%.',ebit:'FY26 EBIT grew 24% against 11% fixed asset growth.',export:'International volumes rose 20% in FY26.',brand:'FY26 accessories grew 32% and apparel grew 21%.',spares:'Spare parts sales rose 18%.',ev:'The electric motorcycle platform launched in April 2026.',debt:'Group borrowings edged from ₹514 Cr in March to ₹515 Cr in September.',cost:'Q2 interest rose from ₹19 Cr to ₹22 Cr.',equity:'Debt was about 2% of September equity of ₹25,941 Cr.',price:'The share closed at ₹8,460 against ₹8,328 the prior day.',volume:'Volume rose from 2.31 lakh to 5.35 lakh shares.',rs:'The saved one-year return was 18.8% versus −0.49% for Nifty.'},
 machine:[[4,'growth units export','vq'],[4,'price volume rs','p'],[5,'brand spares|Sales extend beyond the motorcycle purchase.','v'],[4,'roce ebit|Earnings outpaced investment in fixed assets.','vd'],[4,'profit margin equity','dq'],[4,'ev export brand','v'],[4,'growth units rev','vq']],
 cylinders:[
 [4,3,'units rev export','ev|New deliveries could broaden the customer base.|Track EV units and sales separately.','qv'],
 [2,3,'rev op|Profit growth lagged sales by about four percentage points.','units|Higher throughput may improve absorption.|Check factory utilisation and costs per unit.','qd'],
 [2,3,'margin op|Margin declined about 80 basis points YoY.','brand spares|Check whether higher accessory sales offset launch costs.','dv'],
 [4,0,'debt equity cost','Low leverage limits further savings.|No material repayment target identified.|Check net cash after expansion spending.','d']],
 plugs:{M1:['Adverse','FY26 labour code changes triggered a ₹55.45 Cr charge.|It reduced reported earnings in the period.|Check whether the cost recurs.','v'],
 M2:['Watch','ev|The launch establishes an EV offering.|Confirm commercial volumes and contribution.','v'],
 A1:['Live','price volume rs','p'],A2:['Live','growth units|Check retail registrations against dispatches.','vq'],A3:['Live','brand spares|Check repeat purchase rates across the owner base.','v'],
 C3:['Live','growth export|Overseas sales broaden the premium motorcycle market.','v'],
 H1:['Live','roce ebit|The earnings increase exceeded fixed asset growth.','vd'],
 H2:['Watch','ev|Development spending has reached the launch phase.|Measure commercial returns once deliveries scale.','v'],
 H3:['Live','FY26 sales grew 24%.|Total assets rose 18%.|Sales grew six percentage points faster than assets.','d'],
 N2:['Live','export growth|Check country-level profitability as volumes grow.','v'],
 N3:['Live','brand spares|Existing owners are buying more than motorcycles.','v'],
 E1:['Watch','ev|The product launch is complete.|Confirm sustained production and deliveries.','v'],
 E2:['Adverse','rev op margin','dq'],E3:['Live','units rev profit','dq']}
 }
}
const pilotNames=['Mega Tailwinds & Trends','Price Volume Action','Competitive Advantage','High ROCE','Improvements','New Initiatives','Execution']
const pilotMeaning=['Structural changes supporting demand','Share price movement and trading participation','What protects the business from competition','How efficiently the business earns on capital employed','Changes in cost, efficiency and financial performance','Products, markets and channels opening up','What management has delivered']
const pilotCylinder=['Sales Growth','Operating Leverage','Margin Expansion','Debt Reduction']
const pilotWeights=[10,10,15,20,15,10,20]
const plugMeaning=[
'Policy changes affect costs or demand.','A growing industry creates demand for the company’s offering.','Demand shifts towards organised businesses.',
'Price strength attracts trading participation.','Demand rises for the company’s products.','Barriers make it harder for competitors to take sales.',
'The company wins a larger share of its market.','Competitors leave and the survivors gain business.','A large market leaves room to expand.',
'Profits grow as the business reinvests.','Product development may create future earnings.','Sales grow with less capital tied up per unit.',
'Changes in debt affect the interest burden.','Working capital releases or absorbs cash.','New leadership changes how the business operates.',
'The mix shifts towards higher-value products.','Expansion opens a new geographic market.','Existing channels sell more products.',
'A project moves into commercial production.','Scale changes how much sales growth reaches profit.','Customer demand translates into realised earnings.']
const actionDefinitions={
 N1:'Product Mix Change · Is the established business funding a higher-value use of its skills with a growing sales share and better returns?',
 N2:'The New Door · Is the existing offering generating sales from a previously unserved geography or customer group?',
 N3:'New Train, Same Track · Is a distinct new offering generating incremental profitable sales through an established channel?',
 I1:'Debt Detox · Has repayment of burdensome debt durably reduced interest claims on earnings without damaging the business?',
 I2:'Cash Unlocked · Are collections or inventory improving sustainably while sales grow and cash funds expansion?',
 I3:'New Captain · Has a dated change in control or executive leadership repaired an operating weakness and improved results?',
 H1:'The Flywheel · Do retained profits fund expansion that earns comparable returns and increases earnings per share?',
 H2:'Invisible Capex · Does development charged to expenses create repeat orders, paid products or measurable savings?',
 H3:'Asset Light Shift · Who pays for added capacity, who bears the remaining risk and how much margin stays with the company?',
 C1:'Territory Capture · Is the company gaining share over several years while protecting margins and collections?',
 C2:'Survivor’s Feast · Has a rival permanently withdrawn capacity, allowing the survivor to improve utilisation and pricing?',
 C3:'Small Fish, Big Pond · Is a small player gaining share in a large, fast-growing accessible market and financing expansion internally?',
 M1:'Which rule changed, and how did it affect orders, realised earnings or costs?',
 M2:'Does the company supply multiple competitors and earn as they invest, regardless of who wins?',
 M3:'Are customers moving from informal providers to this company, with sustained market share gains and resilient margins?',
 A1:'A sector clears a base of at least 12 months on a monthly close. Confirm relative strength against Nifty 500 at a new high, broad participation and sustained demand. Monitor monthly support.',
 A2:'Scarcity or trust lets the seller collect before it funds production. Check customer advances relative to sales, collection days, working capital and cash after capex.',
 A3:'Demand outruns qualified supply for years. Trace repeat awards, technology, qualification times and new entrants to pricing, product mix or margin gains.'
}
function pilotModel(key,r=pilotReports[key]){
 const machine=r.machine.map(([rating],i)=>rating*pilotWeights[i]/50)
 const engine=r.cylinders.map(([existing,future])=>[existing*.3,future*.2])
 const sum=n=>n.reduce((u,v)=>u+v,0)
 const plugs=machineMap.flatMap(([c,title],i)=>r.plugs[c]?[{c,title,meaning:['action-v2','m-v1','c-v1','h-v1','i-v1','n-v1'].includes(r.plugs[c][3]?.framework)?actionDefinitions[c]:r.bucket==='Private Sector Banking'?bankMeaning[i]:plugMeaning[i],data:[verdict(r.plugs[c][0]),...r.plugs[c].slice(1)]}]:[])
 return {r,plugs,machine,engine,m:sum(machine),f:r.format?cylinderScore(r.cylinders):sum(engine.flat()),live:plugs.filter(o=>o.data[0]==='Live').length}
}
function pilotKey(v){
 const key=normalize(v?.research?.ticker||v?.ticker||'')
 return (v?.format==='TTI-V1'||v?.date==='2026-12-15'&&frozen.includes(key))&&Object.hasOwn(pilotReports,key)?key:''
}
function hospitalSummary(metrics,nh,auto){
 if(auto){const parts=metrics.split('·').map(x=>x.trim().split(': '));if(parts.length!==6||parts.some(x=>x.length!==2))return '<p>'+esc(metrics)+'</p>';const row=a=>'<dl>'+a.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>';return '<section class=hospitalSummary><h2>Executive summary</h2>'+row(parts.slice(0,3))+'<br>'+row(parts.slice(3))+'</section>'}
 const labels=nh?['Typical occupancy · India','Estimated daily ARPOB · India','India hospitals EBITDA margin']:['Occupancy','Estimated ARPOB','Hospital EBITDA margin']
 const values=metrics.split('·').map(part=>part.match(/[₹0-9][0-9,.–]*%?/)?.[0])
 const body=values.length===3&&values.every(Boolean)
  ? '<dl>'+values.map((v,i)=>'<div><dt>'+labels[i]+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>'
  : '<p>'+esc(metrics)+'</p>'
 return '<section class="hospitalSummary"><h2>Executive summary</h2>'+body+'</section>'
}
function pilotDisplay(){
 const {r,plugs,machine,engine,m,f}=pilotModel(pilotKey(a),a.sparkSupplement?reviewModel(a):undefined)
 $('nseHistoryLink').hidden=pilotKey(a)!=='NSE'
 const source={s:['Standalone','https://www.screener.in/company/'+r.symbol+'/'],d:['Group financials','https://www.screener.in/company/'+r.symbol+'/consolidated/'],b:['Dispatches','https://www.bajajauto.com/report/bajaj-report-2026.html'],...r.sources}
 const out=(url,label)=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(label)+' ↗</a>'
 function refs(ids){
  return '<footer>'+[...new Set(ids)].map(id=>out(source[id][1],source[id][0])).join('')+'</footer>'
 }
 function bullets(t,id){
  const explanation=evidenceContext(r,id,t)
  const question=r.bucket==='Private Sector Banking'&&['H','X3','Y3'].includes(id)?'How do returns, asset quality and funding costs compare with last year?':reviewQuestions[id]
  const intro=['action-v2','m-v1','c-v1','h-v1','i-v1','n-v1'].includes(r.plugs?.[id]?.[3]?.framework)?'Reviewed '+r.plugs[id][3].reviewed+' · Previously '+r.plugs[id][3].previous:explanation||question
  const list=t.split('|').map(v=>v.trim()).filter(v=>!/^Q2 FY27 review$|^No separate material activation established$/.test(v)).flatMap(v=>v.split(' ').every(k=>Object.hasOwn(r.facts,k))?v.split(' ').map(k=>r.facts[k]):[v]).map(v=>'<li>'+esc(gmmReview(r)&&Object.hasOwn(gmmEvidence,v)?gmmEvidence[v]:v).replace(/(₹?[−+]?\d[\d,]*(?:\.\d+)?(?:%| Cr| lakh)?)/g,'<strong>$1</strong>')+'</li>').join('')
  return (intro?'<p class="reviewContext">'+esc(intro)+'</p>':'')+'<ul>'+list+'</ul>'
 }
 const rows=name=>plugs.filter(o=>o.data[0]===name)
 const score=(title,val,i)=>'<button class="ptile" aria-controls="panel" aria-pressed="'+(tab===i)+'" onclick="choose('+i+')"><span>'+title+'</span><b>'+fmt(val)+' <small>/ '+(i===3?610:10)+'</small></b></button>'
 const reportPeriod=esc(r.period||'Q2 FY 2027')
 $('heading').innerHTML='<div class="phead"><h1>'+esc(r.name)+' <small class=capTag>'+quarterCaps[pilotKey(a)]+' Cap</small></h1>'+'<span>'+esc(chartSymbol(r)==='BSE:NSE'?'BSE:NSE':chartSymbol(r).replace(':',' · '))+'　 /　'+reportPeriod+'</span></div>'+(r.metrics?companySummary(r,pilotKey(a)):'')
 $('tiles').innerHTML='<div class=quarter>'+reportPeriod+'</div>'+score('MACHINE',m,0)+score('Four Cylinder',f,1)+'<div class="ptile">'+momentumBar(a.company,activeSpark,true)+'</div>'+score('Business Rank',businessModel(pilotKey(a)).total,3)+'<div class="ptile tech"><span>Technical Analysis <small>('+displayDate(weeklySnapshots[pilotKey(a)].checked)+')</small></span>'+technicalTile(pilotKey(a))+out(chartURL(r),'View Chart')+'</div>'
 const start=(t,note)=>'<h2>'+t+'</h2><p class="pnote">'+note+'</p><div class="pcards">'
 const card=(code,title,pts,sub,body)=>'<article><div class="ptop"><span>'+code+'</span><h3>'+title+'</h3>'+(pts?'<b>'+pts+'</b>':'')+'</div><p>'+sub+'</p>'+body+'</article>'
 let html
 if(tab===3)html=businessPage(pilotKey(a),out,refs)
 else if(tab===0){
  html=start('MACHINE',r.format?''+reportPeriod+' · '+esc(r.scope)+' · Weekly chart checked '+displayDate(r.weekly.checked):'Market observations compare 14 and 15 December 2026.')+r.machine.map(([rating,t,ids],i)=>card('MACHINE'[i],r.bucket==="Private Sector Banking"&&i===3?"High ROA and ROE":pilotNames[i],fmt(machine[i])+' / '+fmt(pilotWeights[i]/10),r.bucket==="Private Sector Banking"&&i===3?"Returns on bank assets and equity":pilotMeaning[i],bullets(t,"MACHINE"[i])+refs(ids))).join('')+'</div>'
 }else if(tab===1){
  html=start('Four Cylinder',''+reportPeriod+' · '+esc(r.scope)+'. New triggers are conditional estimates.'+(r.cylinders[3][0]===null?' Debt reduction is N/A. The first three cylinders are scaled from 7.5 to 10.':''))+r.cylinders.map(([v,w,existing,future,ids],i)=>'<article class="cyl"><div class="ptop"><span>0'+(i+1)+'</span><h3>'+pilotCylinder[i]+'</h3><b>'+(v===null?'N/A':fmt(engine[i][0]+engine[i][1])+' / 2.5')+'</b></div>'+(i===3&&r.debtReview?'<p>'+esc(r.debtReview.reason)+'</p><details><summary>Debt scoring rule</summary><p>Zero or negligible funded debt earns 2.5. A material borrowing increase of 15% or more earns zero. Otherwise current points range from 0.3 for a 5–15% increase to 1.2 for a reduction of at least 15%. The outlook rewards cash available after investment, targets and funded repayments. Leases are shown separately.</p></details>':'')+'<div class="cpair">'+[existing,future].map((t,j)=>'<section><h4>'+(j?'New':'Existing')+' triggers <b>'+(v===null?'N/A':fmt(engine[i][j])+' / '+(j?'1':'1.5'))+'</b></h4>'+bullets(t,(j?'Y':'X')+i)+'</section>').join('')+'</div>'+refs(ids)+'</article>').join('')+'</div>'
 }else{
  const hits=rows(filter)
  html=start(filter+' Spark Plugs · '+hits.length,''+reportPeriod+' · '+(['No live triggers','Story','Watchlist','Entry Candidate'][Math.min(3,rows('Live').length)])+' · Subject to technical confirmation. Each trigger appears once.')+hits.map(({c,title,meaning,data})=>card(c,title,'',meaning,bullets(data[1],c)+refs(data[2]))).join('')+'</div>'+(!hits.length?'<p>No '+filter+' Spark Plugs currently recorded.</p>':'')
 }
 $('panel').innerHTML=html
 $('case').innerHTML=$('decision').innerHTML=''
 $('record').innerHTML=record()
}

// Captured from Current Stage / Duration on the NSE 1W chart, 16 Dec IST.
const quarterCaps={TVSMOTOR:'Large',EICHERMOT:'Large',BAJAJAUTO:'Large'}
const weeklySnapshots={
 TVSMOTOR:{stage:'S2',weeks:10,trend:'Uptrend',checked:'16 Dec 2026'},
 EICHERMOT:{stage:'S2',weeks:5,trend:'Uptrend',checked:'16 Dec 2026'},
 BAJAJAUTO:{stage:'S1',weeks:1,trend:'Uptrend',checked:'16 Dec 2026'}
}
const stageNames={S1:'Basing',S2:'Advancing',S3:'Distribution',S4:'Declining'}
function stageMark(custom){
 return custom?'<sup title="User-defined stage and duration" aria-label="User-defined stage and duration">*</sup>':''
}
function technicalTile(key){
 const v=weeklySnapshots[key]
 if(!v)return ''
 return '<div class="snapshot"><strong>'+esc(v.stage)+stageMark(v.manual)+' · '+esc(stageNames[v.stage])+'</strong><div>'+v.weeks+(v.weeks===1?' week':' weeks')+' in stage'+'</div><div>Long-term · '+esc(v.trend)+'</div></div>'
}
function displayDate(value){
 if(!value)return ''
 const date=new Date(/^\d{4}-/.test(value)?value+'T00:00:00Z':value+' UTC')
 return Number.isFinite(date.getTime())?date.toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}):''
}
const bankMeaning=['Regulatory change affects banking economics.','Growing sectors support quality lending.','Digital or formal channels generate measurable business.','Price strength confirms demand.','Buying volume confirms accumulation.','A breakout clears overhead supply.','The bank gains loan or deposit share.','A competitor retreat moves business to this bank.','The bank outgrows an expanding market.','Retained earnings finance profitable lending.','Technology improves cost efficiency.','Recurring fees take a larger share of income.','Asset quality improves as credit losses fall.','Cheaper funding preserves liquidity.','Leadership changes improve operating results.','A shift in loan mix improves risk-adjusted returns.','New channels or segments add profitable business.','Adjacent services generate earnings.','A launch reaches commercial milestones.','Operating profit outpaces income and asset returns rise.','Delivery against stated targets supports earnings.']
