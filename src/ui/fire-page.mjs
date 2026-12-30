// The two source lists and titles are constants. Numeric values come from D1.
export function firePage(model,ticker){
 const tv=ticker==='TVSMOTOR',name=tv?'TVS Motor':'Eicher Motors'
 const {hist,input,rows,scores,total,state}=model
 const {now,prev,volume,eps,price}=input
 const num=(x,d=2)=>Number.isFinite(x)?x.toLocaleString('en-IN',{maximumFractionDigits:d}):'—'
 const groups=['Future earnings & valuation','Incremental ROIC','ROIC decomposition','Unit economics']
 const summaries=[
  'Trailing EPS ₹'+num(eps)+' → year 3 ₹'+num(model.eps3)+' · exit scenario ₹'+num(model.eps3*30,0),
  'Reinvestment '+num(model.reinvest)+'% · capital change ₹'+num(model.capital)+' cr',
  num(hist[4].margin)+'% NOPAT margin × '+num(hist[4].turn)+'× turnover',
  'EBITDA per vehicle ₹'+num(prev[2]*1e7/prev[0],0)+' → ₹'+num(now[2]*1e7/now[0],0)+' · blended'
 ]
 const cards=rows.map((group,i)=>'<article><h2><b>'+'FIRE'[i]+'</b>'+groups[i]+'<span>'+num(scores[i])+' / 25</span></h2>'+
 group.map(r=>'<div class="line">'+r.name+'<span>'+(r.pts===null?'Unverified':num(r.value)+r.suffix)+'</span><strong>'+num(r.pts)+' / '+r.max+'</strong></div>').join('')+
 '<p>'+summaries[i]+'</p><details><summary>Formulas & point bands</summary>'+
 group.map(r=>'<p><strong>'+r.name+'</strong> · '+r.formula+'<br>'+r.limits.map((v,j)=>'≥ '+v+r.suffix+' → '+r.points[j]).join(' · ')+'</p>').join('')+'Below the first threshold earns zero. Missing measures remain unverified.</details></article>').join('')
 const table=(titles,data)=>'<div class="scroll"><table><thead><tr>'+titles.map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+data.map(r=>'<tr>'+r.map((v,i)=>'<td>'+(i?num(v):v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
 const q=x=>[...x,x[1]*1e7/x[0],x[2]*1e7/x[0]]
 const current=q(now),prior=q(prev)
 const operating=table(['Standalone','Q2 FY26','Q2 FY27','YoY %'],['Reported units','Sales · ₹ cr','Operating EBITDA · ₹ cr','PAT · ₹ cr','Basic EPS · ₹','Employees · ₹ cr','Depreciation · ₹ cr','Revenue / unit · ₹','EBITDA / unit · ₹'].map((label,i)=>[label,prior[i],current[i],100*(current[i]/prior[i]-1)]))
 const history=table(['₹ crore unless stated','FY22','FY23','FY24','FY25','FY26'],[
 ...['Revenue','Operating profit','D&A','Effective tax %','Fixed assets','CWIP','Cash cycle · days','Inventory','Trade receivables','Trade payables'].map((title,i)=>[title,...input.annual.map(r=>r[i])]),
 ['NOPAT',...hist.map(h=>h.nopat)],['Operating capital',...hist.map(h=>h.ic)],['ROIC %',...hist.map(h=>h.roic)]])
 const refs=tv?["https://www.screener.in/company/TVSMOTOR/","https://www.tvsmotor.com/-/media/ADA6C8C361C14377B05057069F035605.ashx","https://www.tvsmotor.com/ar-23-24/pdf/Standalone-Financials.pdf","https://www.tvsmotor.com/-/media/F832DA03F2524025A7566FD939C64A0D.ashx","https://www.tvsmotor.com/api/InvestorDownloadData?ItemId=6abcca5a-e990-4612-91de-ea71a45b8777","https://nsearchives.nseindia.com/corporate/TVSMOTOR_04112026174008_NSEBSEInvestorcalltranscript.pdf"]:["https://www.screener.in/company/EICHERMOT/","https://www.eicher.in/content/dam/eicher-motors/investor/financial-and-reports/quarterly-results/Standalone-Financials.pdf","https://eicher.in/content/dam/eicher-motors/investor/financial-and-reports/quarterly-results/Standalone-Financials2.pdf","https://eicher.in/content/dam/eicher-motors/investor/notifications/board---committee-meetings/outcome-of-board-meeting-may-22-2026.pdf","https://www.eicher.in/content/dam/eicher-motors/investor/notifications/board---committee-meetings/outcome-of-board-meeting-november-13-2026.pdf","https://www.eicher.in/content/dam/eicher-motors/investor/notifications/company-update/press-release-may-18-2026.pdf","https://www.eicher.in/content/dam/eicher-motors/investor/media/press-release/eicher-motors-delivers-best-ever-quarter-with-highest-ever-revenue-and-ebitda.pdf","https://www.eicher.in/content/dam/eicher-motors/investor/disclosures-under-regulation-46/disclosure-under-sub-regulation%288%29-of-regulation-30/Monthly%20Sales%20of%20EML%20of%20March%202026.pdf","https://eicher.in/content/dam/eicher-motors/investor/media/press-release/sales-release-september-2026-01-10-2026..pdf"]
 const sources=refs.map((url,i)=>'<a href="'+url+'">'+['Screener standalone','FY22 balances','FY23–24 balances','FY25–26 balances','Q2 results','Capacity plan','Quarterly volume','FY26 units','September units'][i]+'</a>').join(' · ')
 const reason=total===null?'Missing inputs.':total<50?'Below the 50-point floor.':total<65?'Below 65 overall.':Math.min(...scores)<10?'Total clears 65, but '+scores.map((x,i)=>x<10?'FIRE'[i]:'').filter(Boolean).join(', ')+' falls below 10.':'All four components pass.'
 return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${name} · FIRE | Dhanvantari</title><style>
*{box-sizing:border-box}body{margin:0;background:#f2f6fa;color:#143251;font:15px/1.5 system-ui,sans-serif;font-variant-numeric:tabular-nums}
main{max-width:1120px;margin:auto;padding:24px 18px}a,summary{color:#115e89;font-weight:650;cursor:pointer}
header{margin:18px 0;background:#112f50;color:white;padding:24px;border-radius:15px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
small{letter-spacing:1.5px;color:#a1dfda;font-weight:700}h1{margin:6px 0;font-size:28px}header strong{font-size:21px;display:block}
section{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:14px 0}article{background:white;border:1px solid #d4e1eb;border-radius:13px;padding:18px;min-width:0}
h2,.line{display:flex;align-items:center;gap:9px}h2{font-size:17px;margin:0 0 10px}h2 b{background:#d8eee9;color:#086454;padding:5px 11px;border-radius:8px}
span{margin-left:auto;white-space:nowrap}.line,td,th{padding:7px 0;border-bottom:1px solid #e4ecf3}.line span,p,footer{color:#48617a}
.line strong{min-width:50px;text-align:right}p,details,footer,.line{font-size:14px}footer{margin:16px 0}
table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:right;padding:7px}th:first-child,td:first-child{text-align:left}
th{background:#edf4fb}tr:nth-last-child(-n+2) td{font-weight:650;color:#0c685e}
@media(max-width:750px){section{grid-template-columns:1fr}main{padding:12px}article{padding:12px}h2{font-size:15px}.line,td,th{font-size:12px}td,th{padding:6px 3px}}

.scroll{overflow:auto}td,th{white-space:nowrap}article+article{margin-top:12px}section article+article{margin:0}header strong{color:${state==='Ignited'?'#88e2be':state==='Off'?'#ffa7a7':total===null?'#fff':'#ffbf6a'}}.context{padding:12px 16px;border-left:4px solid #148575;background:white}.context p{margin:5px 0}h2{flex-wrap:wrap}
</style><main><a href="/?company=${ticker}">← ${name}</a> &nbsp; · &nbsp; <a href="/#winner">Winner Portfolio</a>
<header><div><small>DHANVANTARI &nbsp; / &nbsp; FIRE 1.1</small><h1>${name}</h1>${ticker} · Q2 FY27 · Standalone</div><div>Independent pilot · 30 Dec 2026<strong>${num(total)} / 100 · ${state}</strong>${reason}</div></header>
<p>Green requires 65 overall and 10 in every component. Orange covers other complete scores ≥50. Red is below 50. Quarterly data is through September 2026. Returns use audited March year ends.</p>
<section>${cards}</section>
<div class="context"><strong>How much does supplier credit affect the result?</strong><p>Three-year ROIIC is ${num(model.roiic)}% after deducting payables and ${num(model.grossReturn)}% before deducting them. Supplier funding shrinks the denominator. Neither rate is a forecast. Reinvestment uses the same capital change, so implied growth is not independent evidence.</p></div>
<article><h2>Vehicle economics</h2>${operating}
<p>${tv?'Two- and three-wheelers.':'Royal Enfield motorcycle volumes, excluding VECV trucks and buses.'} Standalone revenue and EBITDA include parts and other activities. Per-unit figures are blended proxies, sensitive to mix. Incremental margin is ${num(model.incremental)}%. ${tv?'EBITDA is rounded as disclosed.':'EBITDA equals operating revenue less total expenses plus finance cost and D&A.'}</p></article>
<article><h2>Growth and valuation assumptions</h2>
<p>Trailing units = FY26 ${num(volume[0])} + H1 FY27 ${num(volume[1])} − H1 FY26 ${num(volume[2])} = ${num(model.ttm)}. Assume half the H1 volume growth rate, or ${num(model.pace*100)}% yearly. Hold earnings per unit and share count constant. Cap year-three units at the announced ${num(volume[3])} annual plan. Projected units: ${num(model.units3,0)}. New capacity, improved pricing or a different mix would change the result.</p>
<p>Reference ₹${num(price)} · Screener, 30 Dec 2026, ${tv?'12:27 pm':'10:13 am'} IST. The common 30× exit P/E is a scenario, not company guidance. Break-even exit multiple at this EPS is ${num(price/model.eps3)}×. With an unchanged multiple, annual price growth would match modelled EPS growth.</p></article>
<article><h2>Capital and earnings inputs</h2>${history}
<p>NOPAT ≈ (operating profit − D&A) × (1 − effective tax rate). Operating capital proxy = fixed assets + CWIP + inventory + trade receivables − trade payables. Cash, financial holdings and other operating balances are excluded. FY22 supplies the opening balance for FY23. Screener values are rounded. These returns differ from reported ROCE.</p><details><summary>Primary evidence & Screener</summary><p>${sources}</p></details></article>
<footer>Illustrative scoring bands for vehicle manufacturers. No brokerage estimates. No effect on IPR or portfolio eligibility.</footer></main></html>`
}
