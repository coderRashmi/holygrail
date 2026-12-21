const businessRubric=[["Industry Type", "Choose which kind of overall industry it falls; Include high tech in platforms", [["Agri", 10], ["Industrial", 20], ["Services", 40], ["Platform", 50]]], ["Industry Structure", "If Market share > 80% it's monopoly; If top 10 players < 50% it's crowded", [["Monopoly", 25], ["Duopoly", 20], ["Oligopoly", 10], ["Crowded", 5]]], ["Type of Industry Cycle", "Mega trends will be long cycles (>5 yrs); Core cyclicals will be short cycles (<5 yrs)", [["Short Cycles", 10], ["Long Cycles", 20]]], ["Sector Tailwind", "If there is positive news or actions happening in the sector, then select \"Yes\"", [["Yes", 20], ["No", 5]]], ["Company Vs. Opportunity Size", "Think in terms of relative opportunity - both sector growth and market share growth", [["Large", 30], ["Medium", 20], ["Small", 10]]], ["Substitute of Old Economy", "If company is into futuristic business replacing old ways or inefficient companies", [["Yes", 20], ["No", 10]]], ["Product Engagement", "How often the product will be used by it's consumer", [["Frequent", 15], ["Less Frequent", 10], ["Once", 5]]], ["Business Type", "Whether it is B2B, B2C or mix of both", [["B2B", 5], ["B2C", 15], ["Mix", 10]]], ["Margin Profile", "Overall trend as well as future possibility (more important)", [["Steady", 10], ["Increasing", 20], ["Decreasing", 0]]], ["Business Expansion", "Increase in Utilization Levels; New Product Launch; New Capex; New Geography", [["Large", 30], ["Medium", 20], ["Small", 10], ["None", 0]]], ["Product Price Increases", "Market prices going up; Premiumization of products; Moving up the value chain", [["Market Driven", 10], ["Premiumization", 15], ["Value Chain", 20], ["None", 0]]], ["Capital Allocation", "Where is majority of operating cashflows being deployed (assuming at good RoCE)", [["Re-investment", 40], ["Buyback", 30], ["Acquisition", 20], ["Dividend", 10]]], ["Cross-Selling/Up-selling Opportunities", "Possibility of complementary/premium products which could be sold to same customers", [["Yes", 20], ["No", 10], ["Maybe", 0]]], ["Optionalities", "Possibilities of opening new product or business stream with almost no risk", [["Yes", 10], ["No", 0]]], ["Winner Takes It All?", "Traits of network effects and huge scaling opportunities if player wins", [["Yes", 30], ["No", 0]]], ["Primary Trend", "Overall 5-10 years primary trend direction", [["Uptrend", 50], ["Consolidation", 20], ["Downtrend", 0]]], ["Overhead Supply", "How is past supply zones in 0-3 year timeframe", [["Bluesky - ATH", 40], ["Low - 52W High", 30], ["Medium - Resitance Zone", 20], ["High - Reversals", 10]]], ["Relative Strength", "Check whether 6-12 months performance is outperforming index or not", [["Outperforming", 30], ["Neutral", 20], ["Underperforming", 10]]], ["Overall Stage Position", "Broadly which stage it appears based on various characteristics", [["1 - Basing", 20], ["2 - Advancing", 40], ["3 - Distribution", 10], ["4 - Declining", 0]]], ["ADX Indicator", "Based on daily/weekly timeframe where is 13/14 period ADX", [["0-20", 10], ["20-40", 20], ["Above 40", 25]]], ["Price-Volume Synergy", "Price and Volume moving in tandem in the direction of trend", [["Yes", 20], ["No", 10]]], ["Promoter Holding", "Based on latest shareholding what is promoter holding", [["0-25%", 10], ["26-50%", 20], ["Above 50%", 30]]], ["Pledging of Promoter Holding", "Percentage of shares pledged from overall promoter holding", [["0-25%", 10], ["26-50%", 5], ["Above 50%", 0]]]]
const businessData={
 TVSMOTOR:[[2,3,2,1,1,1,1,2,2,1,2,1,1,2,2,1,2,1,2,1,1,3,1],
 ['Manufactures scooters, motorcycles and three-wheelers. Q2 units rose 27%.',
 'TVS held 19.74% of Indian two-wheeler retail in October.',
 'Electric scooters can replace petrol models across multiple ownership cycles. Q2 EV volume grew 133%.',
 'Q2 export volumes grew 35%, adding overseas demand to the domestic EV shift.',
 'EV sales more than doubled while exports grew faster than total units (+27%). Both offer room to scale.',
 'Electric scooters directly replace petrol commuting. EV volumes rose 133%.',
 'Commuter motorcycles and scooters serve daily travel.',
 'Household riders are the main buyers of the scooter and motorcycle range.',
 'Q2 EBITDA margin rose from 12.7% to 13.0% as volumes grew 27%.',
 'The first Norton Atlas rolled out at Hosur in June. Exports grew 35% in Q2.',
 'Revenue grew 44% against 27% unit growth. The gap suggests richer mix, though it includes other revenue effects.',
 'Estimate based on consolidated fixed assets rising from ₹8,634 crore in March to ₹11,075 crore in September and a 19% FY26 payout.',
 'Existing riders can upgrade to premium Apache models and buy service parts.',
 'Norton requires manufacturing and distribution investment. Launch execution carries risk.',
 'At 19.74% retail share, TVS competes with several scaled brands.',
 'Share price compounded at 48% over five years and 28% over ten.',
 '₹4,475.20 closed 3.5% below the ₹4,636.10 yearly high.',
 'Shaktimaan’s top-right weekly panel showed S2 for 10 weeks on 16 December 2026. ₹4,475.20 exceeded the 20-day average of ₹4,462 and 50-day average of ₹4,290. Trend strength is weak.'],
 [23,19.01,969,847,50.27,0],'https://www.ndtvprofit.com/stocks/tvs-motor-company-ltd-share-price-TVSMOTOR','https://www.tvsmotor.com/media/press-release/first-norton-atlas-rolls-out-at-hosur-factory'],
 BAJAJAUTO:[[2,3,2,1,2,1,1,2,2,1,2,3,1,2,2,1,3,1,1,2,1,3,1],
 ['Produces motorcycles, scooters and commercial three-wheelers. Q2 revenue grew 34%.',
 'Bajaj held 9.03% of Indian two-wheeler retail in October.',
 'Expanding motorcycle distribution overseas takes several replacement cycles. Export share rose from 44% to 48%.',
 'Quarterly export volumes climbed from about 600,000 to 750,000 units.',
 'At 48% of Indian two-wheeler exports, further growth depends heavily on expanding the market.',
 'Chetak electric scooters replace petrol models. Management reported double-digit profitability.',
 'Riders and commercial drivers typically use their vehicles daily.',
 'Individual motorcycle and scooter riders drive the core business.',
 'Standalone operating margin improved from 20.45% to 20.85% year on year in Q2.',
 'The Manaus plant adds 20,000 units of annual capacity in Brazil. Export volumes rose about 25%.',
 'KTM and Triumph widen the premium range above commuter motorcycles.',
 'Estimated from the FY26 acquisition of control over KTM. Consolidated assets rose 42% against 23% sales growth.',
 'Shared KTM and Triumph outlets give riders premium upgrade options.',
 'KTM integration requires capital and exposes Bajaj to turnaround risk.',
 'A 9.03% domestic retail share and competing dealership networks limit lock-in.',
 'Share price compounded at 27% over five years and 15% over ten.',
 '₹10,763 closed 13.7% below ₹12,470. Prior trading above the close suggests resistance.',
 'Shaktimaan’s top-right weekly panel showed S1 for 1 week on 16 December 2026. The 20-day average of ₹10,491 is only 0.6% above the 50-day average of ₹10,428.'],
 [20,22.41,477,415,55.95,0.01],'https://www.plenitude.co.in/pages/bajaj-auto-share-price','https://investors.bajajauto.com/ar26/business-combinations-and-acquisition-of-non-controlling-interests/'],
 EICHERMOT:[[2,3,2,1,1,2,1,3,3,1,2,1,1,1,2,1,1,1,2,3,1,2,1],
 ['Manufactures Royal Enfield motorcycles and participates in commercial vehicles through VECV.',
 'Royal Enfield held 5.34% of Indian two-wheeler retail in October.',
 'Premium motorcycle adoption can extend beyond five years. Royal Enfield sold 376,722 units in Q2.',
 'Q2 motorcycle volume rose 15%. FY26 exports grew 20%.',
 'Planned capacity of 20 lakh units is 37% above 14.6 lakh, leaving room for domestic and international growth.',
 'The existing petrol motorcycle range remains central. Electric models have yet to demonstrate comparable scale.',
 'Owners ride regularly for commuting and touring. Service demand recurs between purchases.',
 'Royal Enfield sells to riders. The VECV joint venture also serves commercial fleets.',
 'Q2 operating margin fell from 24.5% to 23.7% despite 15% unit growth.',
 'The ₹958 crore Cheyyar plan adds 5.4 lakh units of annual capacity in Tamil Nadu.',
 'Higher-spec motorcycles and riding gear support premium spending. FY26 apparel revenue rose 21%.',
 'Estimated from the ₹958 crore Cheyyar commitment. FY26 operating cash flow was ₹4,805 crore. The commitment spans multiple periods.',
 'FY26 accessories grew 32%, apparel 21% and spares 18%, showing sales beyond the bike.',
 'Apparel can reach new customers through existing stores without another vehicle plant. FY26 growth was 21%.',
 'Brand loyalty supports repeat sales, but customers can switch brands. Overall retail share was 5.34%.',
 'Share price compounded at 28% over five years and 15% over ten.',
 'The ₹8,525 intraday high cleared the previous ₹8,360 peak. The close was ₹8,460.',
 'Shaktimaan’s top-right weekly panel showed S2 for 5 weeks on 16 December 2026. ₹8,460 exceeded the 20-day average of ₹8,141 and 50-day average of ₹7,627.'],
 [19,41.09,609,426,49.02,0],'https://pivoq.in/stocks/EICHERMOT','https://www.eicher.in/content/dam/eicher-motors/investor/notifications/board---committee-meetings/eml-press-release-february-102026.pdf#page=2']
}
function businessModel(key){
 if(pilotReports[key]?.format===standard){const v=pilotReports[key];return buildBusiness(v.business.map(x=>x[0]),v.business.map(x=>x[1]))}
 const [choices,notes,[performance,adx,up,down,holding,pledge],pledgeUrl,issuer]=businessData[key]
 const reasons=[...notes.slice(0,17),performance+'% one-year gain versus −0.49% for the Nifty 50.',notes[17],
 'Daily Wilder ADX (14) measured '+adx+' using 50 sessions.',
 'Over 20 sessions, average volume was '+up+'k shares on up days versus '+down+'k on down days.',
 'Promoters held '+holding+'% of equity at 30 September 2026.',pledge+'% of promoter shares were pledged in September 2026.']
 reasons[1]+=' The top four held 82.02% combined.'
 return buildBusiness(choices,reasons,pledgeUrl,issuer)
}
function buildBusiness(choices,reasons,pledgeUrl,issuer){
 const rows=businessRubric.map(([name,desc,options],i)=>{
 const [category,points]=options[choices[i]-1]
 return [name,desc,category,reasons[i],points,Math.max(...options.map(o=>o[1]))]
 })
 const sum=(items,i)=>items.reduce((n,r)=>n+r[i],0)
 const groups=['Sector','Fundamentals','Technicals','Promoter holding'].map((label,i)=>{
 const items=rows.slice([0,5,15,21][i],[5,15,21,23][i])
 return {label,items,points:sum(items,4),max:sum(items,5)}
 })
 return {groups,total:sum(rows,4),pledgeUrl,issuer}
}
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
