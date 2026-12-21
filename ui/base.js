const $=id=>document.getElementById(id), esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),opts=(a,v)=>a.map(x=>'<option '+(x===v?'selected':'')+'>'+esc(x)+'</option>').join('')
const groups=['Future trends','Returns on capital','Economic moat','Execution','Demand & direction','Operating improvements','Market initiatives'],codes=['F','R','EM','EX','D','O','M'],weights=[10,20,15,20,10,15,10]
const profiles={
'Industrials':[25,30,20,25,'Orders converted to sales|Capacity use and asset turns|Incremental margin and input costs|Project returns, receivables and debt stress'],
'Consumption':[30,25,25,20,'Volume, repeat purchases and same-store sales|Store productivity and acquisition payback|Contribution per unit and discount dependence|Lease-adjusted leverage and opening payback'],
'Healthcare & chemicals':[25,25,25,25,'Volumes, approvals and recurring contracts|Occupancy, plant utilisation and yield|Mix and margin resilience|Ramp-up returns and committed funding'],
'IT & technology':[35,20,25,20,'Organic growth and retained revenue|Utilisation and acquisition cost|Delivery margins and pricing|Cash conversion, acquisitions and dilution'],
'Banks':[25,20,20,35],'NBFC':[25,15,20,40],'Microfinance':[20,15,20,45],'Housing finance':[25,15,20,40],
'Life insurance':[25,20,25,30,'Premiums and persistency|Acquisition payback|New business margin|Solvency and asset matching'],
'General insurance':[20,20,30,30,'Premiums and retention|Expense ratio|Claims and combined ratio|Reserves and solvency'],
'Asset management':[35,20,25,20,'Net flows excluding markets|Distribution efficiency|Net fee yield|Cash and reinvestment'],
'Exchanges':[30,20,30,20],'Depositories':[30,25,25,20],'Brokers':[30,20,25,25]}
const lenders=Object.keys(profiles).slice(4,8), isL=s=>lenders.includes(s)
for(let [s,w] of Object.entries(profiles))w[4]??=isL(s)?'Quality lending and funding growth|Cost to income and collections|Spreads after credit costs|Capital, underwriting, provisioning, liquidity and stress':'Active accounts and transactions|Platform cost per transaction|Fee yield and regulatory sensitivity|Capital buffers and technology investment'
const status={
'Strongly live':[3,'#cbf0d8','#075730','Measured financial benefit'],Live:[2,'#e1f7e8','#126036','Operationally confirmed'],Emerging:[1,'#fff1b6','#715500','Credible progress to watch'],Watch:[0,'#eef1f6','#425872','Net impact unresolved'],Adverse:[-2,'#ffe1e1','#9f2323','Confirmed deterioration'],'Severely adverse':[-3,'#8f1d30','#fff','Material damage'],Inactive:[0,'#eef1f3','#465968','No current trigger'],Expired:[0,'#495964','#fff','Past impact ended'],Unverified:[0,'#deecff','#1c5494','Insufficient evidence'],'N/A':[0,'#eee','#535353','Not applicable with reason']}
const checks=['Critical risks','Quality','24% CAGR & value','Technicals','Opportunity cost'],choices=i=>i===0?['Pending','Clear','Block']:['Pending','Pass','Fail']
const dims=['Revenue quality','Improved efficiency','Sustainable margins','Efficient capital'],day=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'})
function empty(){return {company:'',sector:'Industrials',date:day(),current:Array(4).fill(null),forward:Array(4).fill(null),proof:Array(4).fill(''),checks:Array(5).fill('Pending'),notes:'',signals:signals.map(([code])=>[code,'Unverified','',''])}}
