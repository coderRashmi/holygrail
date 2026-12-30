// Server-side TVS snapshot. Only numbers and controlled labels enter markup.
export function firePage(model) {
 const {scores,rows,state,total,blended,changes}=model
 const num=(n,d=2)=>Number.isFinite(n)?n.toLocaleString('en-IN',{maximumFractionDigits:d}):'—'
 const cardNames=['Future earnings & valuation','Incremental ROIC','ROIC decomposition','Unit economics']
 const notes=['Runway and expected price return require an evidence-backed volume ceiling and exit valuation.',
 'A comparable three-year capital series, reinvestment rate and WACC are required.',
 'Use matched operating capital and after-tax operating profit. EBITDA margin cannot substitute for ROIC.',
 'Vehicle-only EBITDA, peer benchmarks and fixed costs per vehicle are unverified. Blended values below earn no points.']
 const cards=rows.map((group,i)=>'<article><h2><b>'+'FIRE'[i]+'</b>'+cardNames[i]+'<span>'+num(scores[i])+' / 25</span></h2>'+
 group.map(r=>'<div class="line">'+r.label+'<span>'+(r.value===null?'Unverified':num(r.value)+r.suffix)+'</span><strong>'+num(r.pts)+' / '+r.max+'</strong></div>').join('')+
 (i===0&&model.estimate?'<p>FY26 actual ₹'+num(model.estimate.base)+' → FY29E ₹'+num(model.estimate.end)+' per share. <a href="https://arihantresearch.arihantcapital.com/mumbai_research/TVS_Motors_Q2FY27_Result_Update.pdf">Arihant estimate</a> · Three fiscal years from FY26. This is an analyst scenario.</p>':'')+
 (scores[i]===null?'<p>'+notes[i]+'</p>':'')+'<details><summary>Formulas & point bands</summary>'+
 group.map(r=>'<p><strong>'+r.label+'</strong> · '+r.formula+'<br>'+r.limits.map((v,j)=>'≥ '+v+r.suffix+' → '+r.points[j]).join(' · ')+'</p>').join('')+'Below the first threshold earns zero. Missing data stays unverified.</details></article>').join('')
 const metrics=[['Units sold','units',0],['Operating revenue · ₹ crore','salesCr'],['EBITDA · ₹ crore','ebitdaCr'],['EBITDA margin · %','margin'],['Employee cost · ₹ crore','employeeCr'],['Depreciation & amortisation · ₹ crore','depreciationCr'],['PAT · ₹ crore','patCr'],['Basic EPS · ₹','eps'],['Revenue per vehicle · ₹*','revenuePerUnit',0],['EBITDA per vehicle · ₹*','profitPerUnit',0]]
 const table=metrics.map(([label,k,d])=>{
  const diff=k==='margin'?blended[0].margin-blended[1].margin:changes[k]
  return '<tr><td>'+label+'</td><td>'+num(blended[1][k],Number(d??2))+'</td><td>'+num(blended[0][k],Number(d??2))+'</td><td>'+(diff>0?'+':'')+num(diff)+(k==='margin'?' pp':'%')+'</td></tr>'
 }).join('')
 return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TVS Motor · FIRE | Dhanvantari</title>
<style>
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
</style><main><a href="/?company=TVSMOTOR">← TVS Motor</a> &nbsp; · &nbsp; <a href="/#winner">Winner Portfolio</a>
<header><div><small>DHANVANTARI &nbsp; / &nbsp; FIRE PILOT</small><h1>TVS Motor Company</h1>TVSMOTOR · Q2 FY27 · Standalone · 30 Sep 2026</div><div>FIRE score<strong>${num(total)} / 100 · ${state}</strong>UE01 · Vehicle manufacturing</div></header>
<strong>${total===null?'Score withheld until all four components are verified.':'All four components verified.'}</strong>
<p>Green requires 65 or more and at least 10 in each component. Orange covers other complete scores of 50 or more. Red is below 50.</p>
<section>${cards}</section>
<article><h2>Operating results & vehicle economics</h2><table><thead><tr><th>Measure</th><th>Q2 FY26</th><th>Q2 FY27</th><th>YoY</th></tr></thead><tbody>${table}</tbody></table>
<p>* Blended proxy only. Standalone revenue or EBITDA in crore × 10,000,000 ÷ reported units sold. Includes other operating activities and changes in product mix. This is neither a vehicle selling price nor a vehicle-only profit measure.</p>
<a href="https://www.tvsmotor.com/api/InvestorDownloadData?ItemId=6abcca5a-e990-4612-91de-ea71a45b8777">TVS Motor filing · 28 Oct 2026</a> · Standalone statement and results release. EBITDA is rounded to whole crore.</article>
<footer>Experimental scoring bands · No adjustment to IPR, eligibility or Pulse. Quarterly history belongs in QoQ.</footer></main></html>`
}
