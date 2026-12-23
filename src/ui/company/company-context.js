// Explanations accompany the original evidence. Match the period and underlying evidence
// so subsequent updates cannot silently inherit a previous quarter's interpretation.
function gmmReview(r){
 return r.ticker==='GMMPFAUDLR' && r.period==='Q2 FY 2027' && r.date==='2026-12-18' && /13\.6%/.test(r.metrics)
}
// Only the complete labelled V2 form opts in. Preserve legacy metric layouts.
const thesisLabels=['Business','Segments','Drivers','Pipeline','Results','Risks','Milestones']
function thesisParts(metrics){
 if(typeof metrics!=='string')return null
 const parts=metrics.split('·').map(s=>s.trim())
 if(parts.length!==thesisLabels.length||!parts.every((s,i)=>s.startsWith(thesisLabels[i]+' — ')))return null
 return parts.map((s,i)=>s.slice(thesisLabels[i].length+3).trim())
}
function companySummary(r,key){
 const thesis=thesisParts(r.metrics)
 if(thesis){
  const line=i=>'<p><strong>'+thesisLabels[i]+'</strong> '+esc(thesis[i])+'</p>'
  return '<section class="hospitalSummary"><h2>Executive summary</h2>'+[0,4,5,6].map(line).join('')+
   '<details><summary>Segments, growth drivers and pipeline</summary>'+[1,2,3].map(line).join('')+'</details></section>'
 }
 if(['NH','APOLLOHOSP'].includes(key))return hospitalSummary(r.metrics,key==='NH',false)
 const wrap=body=>'<section class="hospitalSummary"><h2>Executive summary</h2>'+body+'</section>'
 if(gmmReview(r))return wrap('<dl><div><dt>Q2 FY27 sales · year on year</dt><dd>+18%</dd></div><div><dt>Reported EBITDA margin · Q2 FY27</dt><dd>10.3%</dd></div><div><dt>Return on capital employed · FY26</dt><dd>13.6%</dd></div></dl><p>GMM Pfaudler makes corrosion-resistant equipment for process plants. Customers placed ₹1,198 crore of orders in the quarter, up 36% year on year. That exceeded sales of ₹1,065 crore and lifted the order backlog to ₹2,446 crore.</p><p>Despite higher sales, EBITDA fell from ₹122 crore to ₹110 crore year on year. Loss-making European units cost the group ₹29 crore in quarterly EBITDA. Watch whether moving production to Poland and India improves the reported margin and releases cash.</p>')
 const parts=r.metrics.split('·').map(x=>x.trim())
 if(parts.length===6&&parts.every(x=>x.split(': ').length===2))return hospitalSummary(r.metrics,false,true)
 return wrap('<p>'+parts.map(esc).join(' · ')+'</p>')
}
const gmmContext={
 M:'Pharma customers outsource more development and manufacturing, supporting reactor purchases. Excess chemical capacity can delay fresh orders, so demand from other industries matters.',
 A:'The weekly advance has trading support. A rising share price alone cannot confirm that the European plants have returned to profit.',
 C:'Glass lining protects the batch from contamination. Customers can reline vessels instead of replacing them, giving GMM repeat service opportunities. The share of profits from service remains unknown.',
 H:'Returns fell from 22% in FY23 to about 14% in FY26. The group needs higher earnings from its existing plants and acquisitions to recover that level.',
 I:'Closing the UK site and cutting costs in Germany can reduce fixed expenses. The ₹43 crore first-half loss at weaker European units shows that the savings are still incomplete.',
 N:'Heavy engineering orders more than tripled year on year. This broadens the customer base, but margins on these orders will determine their contribution to profit.',
 E:'Overseas operations account for roughly three quarters of sales. Lower operating profit in both regions despite revenue growth makes delivery costs a key test.',
 X0:'Orders exceeded quarterly sales by about ₹133 crore. The backlog supports future revenue only as equipment ships and customers accept it.',
 Y0:'Large Indian heavy engineering orders boosted intake. The fall in process systems orders shows why one strong quarter cannot be extrapolated across divisions.',
 X1:'EBITDA recovered faster than sales from June to September. Compared with last September, higher sales still generated less operating profit.',
 Y1:'The transfer to Poland and India could spread fixed costs over more output. Management expects most of the benefit from FY28, so it remains conditional.',
 X2:'Both regions earned less operating profit per rupee of sales than a year earlier. Overseas weakness alone cannot explain the decline.',
 Y2:'The 15.9% calculation removes both sales and losses of selected European entities. It cannot be applied to the entire group’s revenue.',
 X3:'Cash fell by ₹206 crore while borrowings fell by ₹103 crore. On the company’s presentation basis, net debt therefore rose from ₹147 crore to ₹250 crore.',
 Y3:'Refinancing may lower interest costs. Sustainable debt reduction also requires customer collections to cover investment and operating needs.',
 M1:'A policy announcement would matter if it changed plant investment or equipment costs. The review identified no measurable effect.',
 M2:'Contract drug manufacturing supports reactor demand, but GMM has not isolated the sales attributable to this trend.',
 M3:'There is no evidence that buyers switched from informal fabricators to qualified suppliers during this quarter.',
 A1:'Two high-volume advances in December attracted buyers. The later close above both sessions supports the price signal.',
 A2:'GMM booked about ₹113 of new orders per ₹100 of sales. This improves visibility but leaves execution and collection risk.',
 A3:'Technical qualifications can protect existing business. The review found no new certification that excluded rivals this quarter.',
 C1:'A large existing market position does not establish a gain. The comparison needs GMM and industry sales for the same products and dates.',
 C2:'The UK facility belonged to GMM. Its closure reduces internal capacity and provides no evidence of customers switching from a rival.',
 C3:'New industries expand the pool of buyers. Their share of GMM orders cannot tell us how much of the wider market GMM has captured.',
 H1:'Strong operating cash generation helps fund expansion. Returns on the additional capital still need to recover.',
 H2:'Product development may create future earnings, but the disclosures do not connect development spending with profit from specific launches.',
 H3:'Fixed assets rose by ₹170 crore in six months. The group has yet to show it can grow with less capital per rupee of sales.',
 I1:'The ₹116 crore repayment figure describes financing transactions. After accounting for the fall in cash, the balance sheet shows higher net debt.',
 I2:'Customers advanced ₹102 crore less while inventory grew ₹25 crore. GMM had to fund an extra ₹127 crore of stock before allowing for supplier credit.',
 I3:'Restructuring began before the leadership transition. Later cost savings need to be separated from measures already in place.',
 N1:'Faster growth in mixing, filtration and systems may improve the mix. Divisional profit margins are needed to confirm the benefit.',
 N2:'Moving manufacturing to Poland can lower costs. It does not establish that GMM gained customers in a new country.',
 N3:'The same plant can buy reactors, mixers and filters. Sales by customer would show whether that opportunity is turning into repeat orders.',
 E1:'The next milestone is commercial output from the transferred lines, measured by shipments and cost per unit.',
 E2:'Revenue rose 18% but EBITDA fell about 10% year on year. The weaker European units absorbed ₹29 crore of quarterly EBITDA, limiting the benefit of higher sales.',
 E3:'Profit before tax improved from June but stayed below last September. Order conversion has supported revenue more consistently than profit.'
}
function evidenceContext(r,id,t){
 if(gmmReview(r)&&Object.hasOwn(gmmContext,id))return gmmContext[id]
 return ''
}
const reviewQuestions={
 M:'Which demand trend is already visible in this company’s results?',
 A:'Did volume and relative strength confirm the price move?',
 C:'What would make it hard for a customer to switch to a competitor?',
 H:'How much profit did the company earn on the capital it used?',
 I:'Which changes have already improved costs or cash flow?',
 N:'Which new offerings have attracted paying customers?',
 E:'How closely did reported results match management’s plans?',
 X0:'How much growth came from existing customers, volumes and prices?',
 Y0:'What must happen before new demand becomes reported sales?',
 X1:'Did profit grow faster than sales as existing capacity filled up?',
 Y1:'What level of activity would cover the additional fixed costs?',
 X2:'Which changes in pricing, costs or product mix affected profitability?',
 Y2:'Which improvements could persist after temporary benefits fade?',
 X3:'How did cash, borrowings and financing costs change together?',
 Y3:'What cash will remain for repayments after the business funds growth?',
 M1:'How does the policy affect customers or costs?',M2:'Which customers are spending more, and what do they buy here?',M3:'Is spending moving to organised suppliers?',
 A1:'Did participation persist after the price move?',A2:'How much demand is confirmed and when could it convert?',A3:'What changed to make entry harder for rivals?',
 C1:'Did the company grow faster than its market on a comparable basis?',C2:'Did the company actually win business from an exiting competitor?',C3:'How much of the accessible market could the company realistically serve?',
 H1:'Are new investments generating additional earnings?',H2:'Which development projects now produce commercial returns?',H3:'Can the business grow without tying up proportionately more capital?',
 I1:'Did lower borrowings translate into lower financing costs?',I2:'Did cash collection keep pace with reported profit?',I3:'Which results can be attributed to the new leadership?',
 N1:'Did the shift in sales mix improve profit per unit?',N2:'Has the company won paying customers in a new region?',N3:'Are existing customers buying additional products?',
 E1:'Has the new project started producing revenue?',E2:'How much additional revenue reached operating profit?',E3:'Are orders turning into recognised sales and earnings?'
}
const gmmEvidence={
'Backlog 2446 up 14%':'The order backlog reached ₹2,446 crore, up 14% from September 2025, giving factories more work to deliver.',
'Revenue +18% YoY':'GMM delivered ₹1,065 crore of sales in Q2 FY27, up 18% from ₹902 crore a year earlier.',
'CRT orders 556 up 15%':'Orders for corrosion-resistant technologies rose 15% year on year to ₹556 crore, confirming demand for the core equipment range.',
'India intake 483':'India booked ₹483 crore of orders this quarter. Large heavy engineering contracts made the increase uneven.',
'Heavy engineering orders up 254%':'Heavy engineering won ₹201 crore in orders, up 254% year on year from a small base.',
'Systems orders down 46% temper visibility':'Process systems orders fell 46% year on year to ₹78 crore, reducing the work available for future delivery.',
'Sales +15% QoQ':'Quarterly sales rose from ₹925 crore in June to ₹1,065 crore in September, giving factories more revenue to absorb fixed costs.',
'EBITDA +18% QoQ':'Operating earnings rose from ₹94 crore to ₹110 crore sequentially, slightly faster than sales.',
'YoY EBITDA fell from 122 to 110':'Compared with the same quarter last year, EBITDA fell from ₹122 crore to ₹110 crore despite higher sales.',
'UK closure complete':'The UK factory closed in Q3 FY25, reducing the number of European facilities GMM needs to support.',
'German payroll measures implemented':'GMM reduced staffing in Germany in Q3 FY26 to bring payroll costs closer to current production needs.',
'Poland transfer benefits expected mainly FY28':'Management expects the fuller benefit of European restructuring from FY28. Delays in transferring production could push savings out.',
'India EBIT margin 10.4% vs 13.5% YoY':'In India, operating profit before interest and tax fell from ₹13.50 to ₹10.40 per ₹100 of sales year on year.',
'Overseas 6.8% vs 8.8%':'Overseas operating margin fell from 8.8% to 6.8% year on year, affecting the largest part of group revenue.',
'Group EBITDA margin 10.3%':'The group retained ₹10.30 of EBITDA for every ₹100 of sales in Q2 FY27, down from about ₹13.50 last year.',
'Borrowings 835 to 732':'Borrowings declined from ₹835 crore in March to ₹732 crore in September 2026, reducing gross obligations.',
'Cash 688 to 482':'Available cash and bank balances fell from ₹688 crore to ₹482 crore over the same six months, reducing the liquidity cushion.',
'Net debt/EBITDA 0.4 to 0.6 times':'Net debt rose from 0.4 to 0.6 times EBITDA. Leverage remains modest but moved in the wrong direction.',
'Intake 1198 up 36% YoY':'Customers placed ₹1,198 crore of new orders in Q2 FY27, up 36% from the same period last year.',
'Book to bill 1.13':'For each ₹100 of quarterly sales, GMM booked ₹113 of new work, replenishing more than it shipped.',
'Advances 427 to 325':'Customer advances fell from ₹427 crore in March to ₹325 crore in September, leaving GMM to cover more production costs.',
'Net inventory funding 210 to 337':'After customer advances, GMM had ₹337 crore tied up in stock in September versus ₹210 crore in March.',
'FY22–26 ROCE rounded 13/22/19/13/14%':'Return on capital employed rose from 13% in FY22 to 22% in FY23, then fell to 19% in FY24 and 13% in FY25 before recovering to 14% in FY26.',
'FY26 operating cash 389 vs PAT 52':'FY26 operating cash flow of ₹389 crore exceeded net profit of ₹52 crore. Check whether that cash generation persists after working capital normalises.',
'Goodwill and intangibles 850 vs parent equity 1296 in September':'At September 2026, goodwill and intangible assets of ₹850 crore equalled about 66% of parent equity. Acquisition performance matters for book value.',
'India EBIT 27.23 vs 34.65 YoY':'India earned ₹27.23 crore before interest and tax, down from ₹34.65 crore a year earlier despite modest sales growth.',
'Overseas EBIT 54.49 vs 56.73':'Overseas sales grew about 24% year on year, yet operating profit fell from ₹56.73 crore to ₹54.49 crore.',
'Cash cycle lengthened three days':'Cash was tied up for 24 days in September versus 21 days in March, increasing the need for short-term funding.'
}
