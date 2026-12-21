function rankNumber(n,i){return Number.isFinite(n)?(i>=3?String(n):n.toFixed(2)):'—'}
const metricPurpose=['Business Performance','Business Quality','','Growth Catalysts','Business Attractiveness']
function header(rows,by){
 const periods=[...new Set(rows.map(r=>r.spark?.period).filter(Boolean))]
 const sortButton=([name,id])=>{
  const purpose=metricPurpose[id],arrow=id===by?(ascending?'↑':'↓'):'↕'
  const label=purpose?'<strong>'+purpose+'</strong><span class="method">'+name+' '+arrow+'</span>':name+' '+arrow
  return '<button onclick="sortAll('+id+')" aria-label="Sort by '+(purpose?purpose+' · ':'')+name+'" class="'+(id===by?'active':'')+'">'+label+(id===3?sparkLegend:'')+'</button>'
 }
 const dates=[...new Set(rows.map(r=>displayDate(snapshot(r)?.checked)).filter(Boolean))]
 const date=dates.length===1?dates[0]:dates.length?'dates below':'pending'
 const period=periods.length===1?periods[0]:periods.length?'Latest quarterly assessments':''
 return '<div class="tableHead"><div class="identity">Company Profile</div><div class="quarterBand">Fundamental Analysis'+(period?' <small>· '+esc(period)+'</small>':'')+'</div><div class="technicalBand">Technical Analysis <small>('+esc(date)+')</small></div><span>Rank</span><span>Company</span><span>Market Cap</span>'+qMetrics.map(sortButton).join('')+sortButton(['Stage',5])+sortButton(['Weeks in stage',6])+'<span>View Chart</span></div>'
}
function compact(rows,by,withHeader=true,mixed=false){
 const dates=new Set(rows.map(r=>displayDate(snapshot(r)?.checked)).filter(Boolean))
 return (withHeader?header(rows,by):'')+'<table class=compact><tbody>'+rows.map(r=>{
 const businessLink='#rank/'+encodeURIComponent(r.ticker)
 const company=r.rankOnly?'<a href="'+businessLink+'">'+esc(r.company)+'</a>':r.pending?esc(r.company):'<a title="'+displayDate(r.date)+'" href="'+companyLink(r)+'">'+esc(r.company)+'</a>'
 const scores=r.rankOnly?'<td data-label="MACHINE">—</td><td data-label="Four Cylinder">—</td><td data-label="Live / Adverse / Watch Spark Plugs">'+momentumBar(r.company,r.spark)+'</td><td data-label="Business Rank"><a href="'+businessLink+'">'+r.businessRank+'</a></td>':r.pending?'<td colspan="2">Awaiting review</td><td data-label="Live / Adverse / Watch Spark Plugs">'+momentumBar(r.company,r.spark)+'</td><td>—</td>':qMetrics.map(([label,i])=>'<td data-label="'+metricPurpose[i]+' · '+label+'" class="'+(i===by?'selected':'')+'">'+(i===3?momentumBar(r.company,r.spark):i===4&&r.businessRank!=null?'<a href="'+companyLink(r)+'&amp;view=business">'+r.businessRank+'</a>':rankNumber(r.score[i],i))+'</td>').join('')
 const url=chartURL(r),v=snapshot(r)
 const chart=url?'<a href="'+esc(url)+'" title="'+esc(chartSymbol(r))+'" aria-label="View Chart for '+esc(r.company)+'" target="_blank" rel="noopener noreferrer">View Chart ↗</a>':'—'
 const superPage=location.hash==='#super20'
 const identity='<td>'+(r.rank||'—')+'</td><td><span class="mobileRank">'+(r.rank?'#'+r.rank+' · ':'')+'</span>'+company+(superPage?'<small class="profileSector">'+esc(sectors[r.sector])+'</small>':'')+'</td>'
 return '<tr class="tone'+(r.rank?Math.min(5,r.rank):0)+'">'+identity+'<td data-label="Market cap">'+esc(capOf(r)||r.capStatus||'—')+'</td>'+scores+'<td data-label="Stage">'+esc(v?.stage||'—')+stageMark(r.manualStage)+'</td><td data-label="Weeks in stage">'+esc(String(v?.weeks??'—'))+'</td><td class="chart">'+(v&&(mixed||dates.size>1)?'<small>'+displayDate(v.checked)+'</small>':'')+chart+'</td></tr>'
 }).join('')+'</tbody></table>'
}
