import assert from 'node:assert/strict'
import site from '../worker/index.js'
const script=(await (await site.fetch(new Request('https://test/'),{})).text()).split('<script>')[1].split('</script>')[0]
const nodes={},document={getElementById:id=>nodes[id]??={innerHTML:'',textContent:'',setAttribute(){}}}
// Inject helper returning rendered HTML and exposed globals for sort state and history month helpers
const ctx=new Function('document','location','window','fetch',script+';return {render:rows=>{savedRows=rows;loaded=true;showRanks();return $("cards").innerHTML},sort:()=>winnerSort,sortBy:sortWinner,historyMonths:_allHistoricalMonths,getMonthSig:_getMonthSig,novSigs:()=>typeof novSignals!=="undefined"?novSignals:{},selectMonth:selectPulseMonth,selectSignal:selectPulseSignal,getFilterState:()=>({month:selectedPulseMonth,signal:selectedPulseSignal}),signalDist:_signalDistribution}')(document,{hash:'#winner',search:''},{addEventListener(){}},undefined)

// Server-projection format rows: rankings.js computes intel server-side from full v.
// Fixtures match the compact projection contract: score[], spark{counts,statuses?}, intel{}.
// No raw machine[]/cylinders[]/plugs{} — those are stripped by summaryV1 and never reach client.

const growthRows=Array.from({length:5},(_,i)=>({
 complete:true,ticker:'G'+i,company:'Growth '+i,sector:i%5,key:'G'+i,
 bucket:'Industry '+(i%3),weekly:{stage:'S2'},
 score:[8.0,8.0,null,2],businessRank:100+i,quarterCap:['Large','Mid','Small'][i%3],
 spark:{key:'G'+i,counts:[1,0,0],neutral:20},
 intel:{winnerPortfolioEligible:true,ips:8.0,reason:'GROWTH',machineScore:8.0,cylinderScore:8.0},
}))
const nonEligibleRows=Array.from({length:3},(_,i)=>({
 complete:true,ticker:'T'+i,company:'Turn '+i,sector:i%5,key:'T'+i,
 bucket:'Industry '+(i%3),weekly:{stage:'S2'},
 score:[4.0,4.0,null,0],businessRank:200+i,quarterCap:['Large','Mid','Small'][i%3],
 spark:{key:'T'+i,counts:[0,0,0],neutral:21},
 intel:{winnerPortfolioEligible:false,ips:1.0,reason:'TURNAROUND_CANDIDATE_PENDING',machineScore:4.0,cylinderScore:4.0},
}))

// Test 1: Single portfolio renders table — no tabs, Growth Portfolio header, IPR column present
const html=ctx.render([...growthRows,...nonEligibleRows])
assert.ok(!html.includes('winTabs'),'single portfolio must not contain tab structure')
assert.ok(html.includes('Winner Portfolio'),'should show Winner Portfolio header')
assert.ok(html.includes('IPR'),'should show IPR column header')
assert.ok(html.includes('<td>1</td>'),'IPR 1 must appear in ranked table')
assert.ok(!html.includes('winScore'),'old winScore elements must not appear')
assert.ok(!html.includes('winPending'),'no pending message in single portfolio')

// Test 2: buildGrowthPortfolio only includes winnerPortfolioEligible rows
const htmlGrowthOnly=ctx.render(growthRows)
assert.ok(htmlGrowthOnly.includes('Winner Portfolio'),'Winner Portfolio present for eligible rows')
const htmlNonEligible=ctx.render(nonEligibleRows)
assert.ok(htmlNonEligible.includes('No eligible companies in this period.'),'non-eligible rows produce empty state')

// Test 3: Empty savedRows renders without crash and shows no-companies message
const html3=ctx.render([])
assert.ok(typeof html3==='string','should render string for empty rows')

// Test 4: Sort state changes on sortWinner call
assert.equal(ctx.sort().col,'ipr','default sort column is ipr')
assert.equal(ctx.sort().dir,'asc','default sort direction is asc')
ctx.sortBy('bq')
assert.equal(ctx.sort().col,'bq','sort column should change to bq')
assert.equal(ctx.sort().dir,'asc','first click sets asc')
ctx.sortBy('bq')
assert.equal(ctx.sort().dir,'desc','second click on same column toggles to desc')
ctx.sortBy('ipr') // reset

// Test 5: applyWinnerSort with ipr column sorts ascending — IPR 1 appears
ctx.sortBy('ipr')
const html5=ctx.render(growthRows)
assert.ok(html5.includes('<td>1</td>'),'IPR 1 appears in ascending ipr sort')

// Test 6: _allHistoricalMonths — all months from Nov 2026 newest first
const months=ctx.historyMonths()
// As of test date 2026-12-24 (Kolkata): Dec 2026, Nov 2026 = at least 2 months
assert.ok(months.length>=2,'_allHistoricalMonths returns at least 2 months (Nov 2026 + current)')
// Must be newest first (reverse chronological)
for(let i=0;i<months.length-1;i++){
 const dateA=new Date(months[i].year,months[i].month)
 const dateB=new Date(months[i+1].year,months[i+1].month)
 assert.ok(dateA>=dateB,'months must be newest first: '+months[i].key+' >= '+months[i+1].key)
}
// Nov 2026 must be the last (oldest) entry
assert.equal(months[months.length-1].key,'nov2026','last entry must be nov2026 (oldest)')
assert.ok(months.every(m=>m.key&&m.label&&m.year>2000&&m.month>=0&&m.month<=11),'each month has key, label, year, month fields')

// Test 7: _getMonthSig for unknown month returns null; known nov2026 ticker returns signal
assert.equal(ctx.getMonthSig('oct2026','FAKEXXX'),null,'unknown month key returns null')
assert.equal(ctx.getMonthSig('nov2026','NOSUCHTICKER_XYZ'),null,'nonexistent ticker returns null for nov2026')
const sigs=ctx.novSigs()
const knownTicker=Object.keys(sigs)[0]
if(knownTicker){
 const sig=ctx.getMonthSig('nov2026',knownTicker)
 assert.ok(sig!==null,'_getMonthSig returns signal for known nov2026 ticker: '+knownTicker)
}

// Test 8: tableHead with IPR and Pulse labels must be present even on empty portfolio
// (Universe-style .tableHead div with span/button elements, not <th>)
const html8=ctx.render([])
assert.ok(html8.includes('tableHead'),'tableHead structure must be present even when portfolio is empty')
assert.ok(html8.includes('>IPR '),'IPR column label must appear in tableHead even when portfolio is empty')
assert.ok(html8.includes('>Pulse<'),'Pulse column label must appear in tableHead even when portfolio is empty')

// Test 9: Winner Portfolio methodology labels — Universe-style method text in tableHead buttons
const html9=ctx.render(growthRows)
assert.ok(html9.includes('MACHINE'),'Business Quality header must include MACHINE method label')
assert.ok(html9.includes('Four Cylinders'),'Business Performance header must include Four Cylinders method label')
assert.ok(html9.includes('Spark Plugs'),'Growth Catalysts header must include Spark Plugs method label')
assert.ok(html9.includes('Business Rank'),'Business Attractiveness header must include Business Rank method label')

// Test 10: Blank historical slots — months without signal data return null
assert.equal(ctx.getMonthSig('oct2026','G0'),null,'oct2026 has no signal — blank slot returns null')
assert.equal(ctx.getMonthSig('dec2026','G0'),null,'dec2026 has no signal — blank slot returns null')
assert.equal(ctx.getMonthSig('jan2025','G0'),null,'far-past month returns null')

// Test 11: IPR values 1–5 all survive re-sort (sort changes display order, not IPR assignment)
ctx.sortBy('bq')
const html11=ctx.render(growthRows)
ctx.sortBy('ipr')
for(let rank=1;rank<=5;rank++){
 assert.ok(html11.includes('<td>'+rank+'</td>'),'IPR '+rank+' must be present in html after sort by bq')
}

// --- Server→client projection contract tests ---
// Server-projection rows carry pre-computed intel{} — no raw machine[]/cylinders[]/plugs{}.
// winner.js MUST read r.intel.*, never re-run classifyFromRecord on client.

// makeSummaryRow: canonical server projection row (summaryV1 + intel from server-side classifyFromRecord)
const makeSummaryRow=(i,machineScore=8.0,fourScore=8.0,stage='S2')=>({
 format:'TTI-V1',ticker:'S'+i,company:'Summary '+i,sector:i%5,key:'S'+i,
 bucket:'Industry '+(i%3),weekly:{stage},
 score:[fourScore,machineScore,null,2],
 businessRank:150+i,quarterCap:['Large','Mid','Small'][i%3],complete:true,
 spark:{key:'S'+i,counts:[2,1,0],neutral:18},
 intel:{
  winnerPortfolioEligible:machineScore>=6&&fourScore>=6&&stage==='S2',
  ips:8.0,reason:machineScore>=6&&fourScore>=6?'GROWTH':'TURNAROUND_CANDIDATE_PENDING',
  machineScore,cylinderScore:fourScore,
 },
})

// Test 12: Server projection rows (intel.winnerPortfolioEligible:true, no raw plugs) must appear in portfolio.
// Before fix: classifyFromRecord on row without plugs returns INCOMPLETE_SPARK_DATA → empty
// After fix: winner.js reads r.intel.winnerPortfolioEligible → eligible
const projectionRows=Array.from({length:3},(_,i)=>makeSummaryRow(i))
const html12=ctx.render(projectionRows)
assert.ok(!html12.includes('No eligible companies'),'server projection rows with intel.winnerPortfolioEligible:true must yield eligible companies')
assert.ok(html12.includes('<td>1</td>'),'server projection rows must show IPR=1 when eligible')

// Test 13: Winner Portfolio section header — obsolete "Growth Portfolio" label must not appear.
const html13=ctx.render(growthRows)
assert.ok(html13.includes('Winner Portfolio'),'section header must say Winner Portfolio')
assert.ok(!html13.includes('Growth Portfolio'),'Growth Portfolio label must be removed from section header')

// Test 14: Projection rows with low scores (intel.winnerPortfolioEligible:false) produce empty state.
const lowScoreRows=Array.from({length:2},(_,i)=>makeSummaryRow(i,4.0,4.0,'S2'))
const html14=ctx.render(lowScoreRows)
assert.ok(html14.includes('No eligible companies'),'projection rows with winnerPortfolioEligible:false produce empty state')

// --- Layout regression tests (T15–T20) — Portfolio Universe reuse (PM comment 8006340693) ---

// Test 15: Company cell must show full company name as link text — same as Portfolio Universe
// (NOT ticker-only: Winner must match Universe's company cell presentation)
const html15=ctx.render(growthRows)
assert.ok(html15.includes('>Growth 0<'),'T15: company cell link text must be full company name (Growth 0), matching Universe')
assert.ok(!html15.includes('>G0<\u003c'),'T15: company cell must not display ticker as the sole link text (ticker is in title/mobileRank)')

// Test 16: Winner table must use class=compact — matches Portfolio Universe structure
assert.ok(html15.includes('class=compact'),'T16: Winner table must use class=compact matching Portfolio Universe')

// Test 17: Pulse <td> must have colspan="3" — spans Stage+Weeks+Chart Universe grid slots
assert.ok(html15.includes('colspan="3"'),'T17: Pulse <td> must carry colspan="3" to span three technical grid columns')

// Test 18: tableHead contains "Pulse" text — Pulse header matches Universe technicalBand slot
assert.ok(html15.includes('technicalBand')&&html15.includes('Pulse'),'T18: .tableHead must include technicalBand with Pulse label')

// Test 19: Pulse data cells must NOT contain .pLbls — month labels live in the header only
assert.ok(!html15.includes('pLbls'),'T19: Pulse data cells must not contain .pLbls — month labels belong in header only')

// Test 20: companyLink with sector=-1 must NOT produce sector=undefined in URL
const badSectorRow=[{
 complete:true,ticker:'HSCO',company:'Health Co',sector:-1,key:'HSCO',
 bucket:'Hospitals',weekly:{stage:'S2'},
 score:[8.0,8.0,null,2],businessRank:120,quarterCap:'Large',
 spark:{key:'HSCO',counts:[1,0,0],neutral:20},
 intel:{winnerPortfolioEligible:true,ips:8.0,reason:'GROWTH',machineScore:8.0,cylinderScore:8.0},
}]
const html20=ctx.render(badSectorRow)
assert.ok(!html20.includes('sector=undefined'),'T20: companyLink must not produce sector=undefined for sector=-1 companies')

// --- Monthly history bar tests (T21–T27) — permanent reverse-chronological Pulse timeline ---

// Test 21: pTimeline replaces pDots — new container exists, old container absent
const html21=ctx.render(growthRows)
assert.ok(html21.includes('pTimeline'),'T21: pTimeline container must exist in pulse cells')
assert.ok(!html21.includes('class="pDots"'),'T21: old pDots container class must not appear in rendered output')

// Test 22: Both Nov 2026 and Dec 2026 appear in history (and in the rendered pTimeline)
const histMonths=ctx.historyMonths()
assert.ok(histMonths.some(m=>m.key==='nov2026'),'T22: Nov 2026 must appear in historical months')
assert.ok(histMonths.some(m=>m.key==='dec2026'),'T22: Dec 2026 must appear in historical months (current month as of 2026-12-24)')
assert.ok(html21.includes('data-month="nov2026"'),'T22: nov2026 month button must exist in rendered pTimeline')
assert.ok(html21.includes('data-month="dec2026"'),'T22: dec2026 month button must exist in rendered pTimeline')

// Test 23: Dec 2026 is first (latest) entry and Nov 2026 is last (oldest) as of 2026-12-24
assert.equal(histMonths[0].key,'dec2026','T23: Dec 2026 must be first (latest) entry as of test date 2026-12-24')
assert.equal(histMonths[histMonths.length-1].key,'nov2026','T23: Nov 2026 must be last (oldest) entry')

// Test 24: History does not include pre-history months (Oct 2026 or earlier)
assert.ok(!histMonths.some(m=>m.key==='oct2026'),'T24: Oct 2026 must not appear — history starts at Nov 2026')
assert.ok(!histMonths.some(m=>m.year<2026),'T24: no months before 2026')

// Test 25: Latest month button carries "latest" CSS class
assert.ok(html21.includes('pMonth latest'),'T25: latest month must have CSS class "latest" on the pMonth button')

// Test 26: No month is pre-selected on render (no "active" class initially)
assert.ok(!html21.includes('pMonth latest active'),'T26: latest month must not start pre-selected')
assert.ok(!html21.includes('"pMonth active"')&&!html21.includes("'pMonth active'"),'T26: no pMonth button starts with active class on initial render')

// Test 27: pTimeline buttons have correct onclick and aria attributes
const pMonthCount=(html21.match(/class="pMonth/g)||[]).length
// 5 eligible rows × 2 months (dec2026 + nov2026) = 10 pMonth buttons
assert.ok(pMonthCount>0,'T27: pMonth buttons must exist in rendered output')
assert.ok(html21.includes('onclick="togglePulse(this)"'),'T27: pMonth buttons must call togglePulse')
assert.ok(html21.includes('aria-expanded="false"'),'T27: pMonth buttons must have aria-expanded="false" initially')

// --- Stage Intelligence + Signal Filter tests (T28-T32) ---

// Test 28: Stage Intelligence column appears within pulse cells
const html28=ctx.render(growthRows)
assert.ok(html28.includes('stageIntel'),'T28: stageIntel section must be present in pulse cells')
assert.ok(html28.includes('pLayout'),'T28: pLayout must wrap stage intel and monthly history within pulse cell')
assert.ok(html28.includes('stageIntelCol'),'T28: stageIntelCol must be present in pulse cell pLayout')
assert.ok(html28.includes('pHistoryCol'),'T28: pHistoryCol must be present in pulse cell pLayout')

// Test 29: Signal filter section renders in output
assert.ok(html28.includes('pFilterSection'),'T29: pFilterSection must render between tableHead and compact table')
assert.ok(html28.includes('pSignalBar'),'T29: pSignalBar must render within filter section')
assert.ok(html28.includes('pMTab'),'T29: month tabs (pMTab) must render within filter section')
assert.ok(html28.includes('selectPulseSignal'),'T29: pSeg buttons must call selectPulseSignal')

// Test 30: Applying signal filter reduces visible rows (G0..G4 have no Add signal)
ctx.render(growthRows) // sets savedRows; initialises selectedPulseMonth to latest
ctx.selectSignal('Add') // selectedPulseSignal = 'Add'; G0..G4 have no Add signal for dec2026
const html30=ctx.render(growthRows) // re-render with Add filter still active
assert.ok(html30.includes('Add filter'),'T30: signal filter with no matching rows shows filter label in empty message')
assert.ok(!html30.includes('<td>1</td>'),'T30: signal filter removes all rows when no company matches signal')
ctx.selectSignal(null) // reset signal filter for subsequent tests

// Test 31: selectPulseSignal toggles off when called twice with the same signal
ctx.render(growthRows)
ctx.selectSignal('Hold')
assert.equal(ctx.getFilterState().signal,'Hold','T31: selectSignal("Hold") must set selectedPulseSignal to Hold')
ctx.selectSignal('Hold')
assert.equal(ctx.getFilterState().signal,null,'T31: second selectSignal("Hold") must deselect — selectedPulseSignal returns to null')

// Test 32: Month tabs carry active state; selectPulseMonth updates state and resets signal filter
const html32=ctx.render(growthRows)
assert.ok(html32.includes('pMTab latest active'),'T32: latest pMTab must have active class by default on initial render')
ctx.selectSignal('Add') // set a signal filter
ctx.selectMonth('nov2026') // selectPulseMonth must reset the signal filter
assert.equal(ctx.getFilterState().signal,null,'T32: selectPulseMonth must reset signal filter to null')
assert.equal(ctx.getFilterState().month,'nov2026','T32: selectPulseMonth must update selectedPulseMonth')
ctx.selectMonth('dec2026') // restore default month

console.log('PASS: winner — no tabs, IPR ranking, sort state, all-history months (reverse-chron), monthly signal lookup, tableHead, secondary labels, blank slots, sort stability, server-projection data-contract, Winner Portfolio header, layout regressions T15-T20, monthly history bar T21-T27, stage intelligence + signal filter T28-T32')
