function renderWinnerPreview(visible,q){
 $('pageTitle').textContent='Winner Portfolio · V2 preview'
 $('modes').innerHTML='<a href="#winner">Active Winner Portfolio</a> <a href="#business">Portfolio Universe</a>'
 $('selection').textContent=''
 if(!loaded){$('cards').innerHTML='';return}
 const today=new Date(Date.now()+330*60000)
 const period=4*today.getUTCFullYear()+Math.floor(today.getUTCMonth()/3)+3
 const quarter='Q'+((period-1)%4+1)+' FY '+Math.floor((period-1)/4)
 const data=winnerPreviewV2(savedRows.map(r=>({...r,sectorName:sectors[r.sector],stage:snapshot(r)?.stage,cap:capOf(r),quarter:sparkIndex(r.spark?.period),criticalRisk:r.spark?.criticalRisk})),period)
 $('selection').textContent=data.winners.length+' winners · '+data.waitlist.length+' waitlisted · '+data.reserves.length+' reserves · '+data.monitored.length+' monitored'
 function line(r,i){
  const valid=r.points!==null,c=r.counts
  const spark=valid?'<b>Live '+c.Live+' · Watch '+c.Watch+' · Adverse '+c.Adverse+' · Neutral '+c.Neutral+'</b><small>Weighted '+r.live+' / '+r.watch+' / '+r.adverse+' · Net '+r.net+'/30'+(r.ratio===null?'':' · W/L '+r.ratio.toFixed(2))+'</small>':'—'
  const alternatives=r.alternatives?.length?'<details><summary>Compare alternatives ('+r.alternatives.length+')</summary>'+r.alternatives.map(t=>'<p>'+esc(t)+'</p>').join('')+'</details>':''
  return '<tr><td>'+i+'</td><td><a href="'+companyLink(r)+'">'+esc(r.company)+'</a><small>'+esc(r.ticker)+'</small>'+alternatives+'</td><td>'+esc(r.sectorName||'—')+'<small>'+esc(r.bucket||'—')+'</small></td><td>'+(valid?r.machine:'—')+'</td><td>'+(valid?r.four:'—')+'</td><td>'+spark+'</td><td><strong class="gis'+signalsV2.indexOf(r.gis)+'">'+r.gis+'</strong>'+(r.risks?.length?'<small class="riskV2">Adverse · '+r.risks.join(', ')+'</small>':'')+'<small>'+esc(r.reason)+'</small></td><td>'+(valid?r.businessRank:'—')+'</td><td><b>'+(valid?r.points.toFixed(2):'—')+'</b></td><td>'+esc(r.stage||'—')+'</td></tr>'
 }
 function grid(label,rows){
  const content=rows.map((r,i)=>visible(r)&&(!q||[r.company,r.ticker,r.symbol].some(s=>normalize(s||'').includes(q)))?line(r,i+1):'').join('')
  return '<section class="winGrid previewV2"><header><h3>'+label+' <span>'+rows.length+'</span></h3></header>'+(content?'<div tabindex="0"><table><thead><tr>'+['#','Company','Sector &amp; bucket','MACHINE /10','Four Cylinders /10','Spark Plugs · counts and weights','Growth Inflection Signal','Business /610','Winner /100','Stage'].map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+content+'</tbody></table></div>':'<p>'+(rows.length?'No matches.':'No companies in this group.')+'</p>')+'</section>'
 }
 $('cards').innerHTML='<details class="winRules"><summary>Read-only preview · '+quarter+' · Stage 2 · up to 20 winners</summary><p>Only Potential Growth Inflection qualifies. Weighted Watch must exceed Live with at least four Live plugs. Critical risks exclude candidates. Filters retain ranks. Entry checks remain separate.</p><p>MACHINE × 3 + Four Cylinders × 2.5 + net Spark points + Business Rank × 15/610. '+[...impactV2].join(', ')+' count double. Live earns full weight, Watch half, Adverse subtracts full weight and Neutral contributes zero.</p></details>'+grid('Winner Portfolio',data.winners)+grid('Inflection Waitlist',data.waitlist)+grid('Reserve Portfolio',data.reserves)+grid('Monitored universe',data.monitored)
}
