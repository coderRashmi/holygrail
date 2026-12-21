function businessPage(key,out,refs,report){
 const {groups,total,pledgeUrl,issuer}=report?buildBusiness(report.choices,report.reasons):businessModel(key),r=report||pilotReports[key]
 const solar=r.ticker==='SOLARINDS'&&(r.choices?.[5]??r.business?.[5]?.[0])===1&&(r.choices?.[13]??r.business?.[13]?.[0])===1
 const labels=['Parameter','Description','Selected category','Rationale','Score']
 return '<div class="business"><div class="line space"><div><small>Q2 FY 2027 · Business Rank</small><h2>'+esc(r.name)+'</h2></div><strong>'+total+' / 610</strong></div><p>Quarter ended 30 September 2026 · Technical snapshot '+(r.format?displayDate(r.weekly.checked):"15 December 2026")+'</p>'+(solar?solarBrief():'')+'<table><thead><tr>'+labels.map(l=>'<th scope="col">'+l+'</th>').join('')+'</tr></thead>'+
 groups.map(g=>'<tbody><tr><th colspan="5">'+g.label+' <span>'+g.points+' / '+g.max+'</span></th></tr>'+g.items.map(row=>'<tr class="criterion">'+row.slice(0,5).map((v,i)=>'<td data-label="'+labels[i]+'">'+esc(String(v))+(solar&&i===2&&['Substitute of Old Economy','Optionalities'].includes(row[0])?' · LIVE':'')+(i===4?' / '+row[5]:'')+'</td>').join('')+'</tr>'+(solar&&row[0]==='Industry Structure'&&row[2]==='Oligopoly'?solarPeers():'')).join('')+'</tbody>').join('')+
 '<tfoot><tr><th colspan="5">Business Rank <span>'+total+' / 610</span></th></tr></tfoot></table><h3>Evidence and assumptions</h3>'+(r.format?'<p>'+esc(r.note)+'</p><div class="line">'+refs(Object.keys(r.sources))+'</div></div>':'<p>Categories reflect analyst judgment. Capital allocation uses strategic activity as a proxy. The majority use of operating cash flow remains unconfirmed. Market shares use October 2026 FADA retail data. ADX uses 50 daily bars and can differ from a longer chart history.</p><div class="line">'+refs(['q','v','d'])+out(issuer,'Company disclosure')+out(pledgeUrl,'Pledge data')+out('https://www.fada.in/images/press-release/16aed49cca8e14FADA_Press_Release_Oct_26.pdf#page=9','FADA')+out('https://stockanalysis.com/quote/nse/'+r.symbol.replace('-','_')+'/history/','Daily prices and volume')+out('https://aftermarkets.in/indices/nifty-50','Nifty 50')+'</div></div>')
}

function solarBrief(){
 return '<section class="solarBrief"><h3>Executive summary</h3><strong>Old Economy Substitution · YES / LIVE &nbsp; · &nbsp; Optionalities · YES / LIVE</strong><p>Specialised Oligopoly with Duopoly-like positioning in select defence programmes. Solar combines industrial explosives, DRDO technology transfers and integrated defence manufacturing. Management has taken indigenous grenades from development to Army delivery and expanded into rockets and unmanned systems. Track incremental capital and cash returns as new programmes scale.</p></section>'
}
function solarPeers(){
 const peers=[
 ['Munitions India','Ammunition, explosives and rockets',5],
 ['Premier Explosives','Defence explosives, propellants and DRDO programmes',4],
 ['Bharat Forge / Kalyani','Ammunition and defence manufacturing',3],
 ['SMPP','Ammunition and defence components',3],
 ['Adani Defence','Ammunition and unmanned systems',3],
 ['Bharat Dynamics','Missiles and related systems, partly complementary',2]]
 return '<tr class="solarEvidence"><td colspan="5"><section><strong>Competitive overlap</strong><p>Indicative product overlap on a five-point scale. These bars do not measure market share or add ranking points.</p>'+
 peers.map(([name,area,n])=>'<div class="solarPeer"><b>'+name+'</b><span>'+area+'</span><span class="solarScale"><span class="solarTrack" aria-hidden="true"><i style="width:'+20*n+'%"></i></span>'+n+'/5</span></div>').join('')+
 '<h4>Competitive moat</h4><p><b>Closest identified competitors.</b> Munitions India and Solar’s Economic Explosives (EEL) were the two ammunition production agencies named in guided Pinaka trials. The Ministry contracted them for different rocket variants. Premier Explosives overlaps in industrial explosives, defence propellants and DRDO work. Neither observation establishes exclusive supply.</p>'+
 '<p><b>Partial competitors.</b> Kalyani competes in advanced ammunition, SMPP in ammunition components and Adani in ammunition and unmanned systems. Shared categories do not establish competing bids for Nagastra or Bhargavastra.</p>'+
 '<p><b>Programme partners and barriers.</b> DRDO is a technology partner. Bharat Dynamics has complementary missile-system capabilities. Solar’s BrahMos booster production does not establish exclusive supplier status. Licensing, qualification and the ability to turn transferred technology into contracted production protect incumbents. No reviewed peer matched the full combination of industrial explosives, ammunition, propulsion and unmanned systems.</p></section></td></tr>'
}
