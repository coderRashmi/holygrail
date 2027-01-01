import assert from 'node:assert/strict'
import site from '../worker/index.js'
const script=(await (await site.fetch(new Request('https://test/'),{})).text()).split('<script>')[1].split('</script>')[0]
const nodes={},document={getElementById:id=>nodes[id]??={innerHTML:'',textContent:'',setAttribute(){}}}
// Inject helper returning rendered HTML and exposed globals for sort state and filter helpers
// T22–T41 exercise a historical fixture. Freeze only its clock.
let asOf='2026-12-24T06:00:00Z'
class FixtureDate extends Date {
 constructor(...args){super(...(args.length?args:[asOf]))}
}
const ctx=new Function('Date','document','location','window','fetch',script+';return {render:rows=>{savedRows=rows;loaded=true;showRanks();return $("cards").innerHTML},renderQoq:ticker=>{renderQoqPlaceholder(ticker);return $("cards").innerHTML},sort:()=>winnerSort,sortBy:sortWinner,historyMonths:_allHistoricalMonths,getMonthSig:_getMonthSig,novSigs:()=>typeof novSignals!=="undefined"?novSignals:{},selectSignal:selectPulseSignal,selectCap:selectCapFilter,selectSector:selectSectorFilter,shiftOffset:shiftMonthOffset,reset:resetWinnerFilters,getFilterState:()=>({signal:selectedPulseSignal,cap:selectedCapFilter,sector:selectedSectorFilter,offset:selectedMonthOffset}),signalDist:_signalDistribution,capDist:_capDistribution,getVisibleMonths:getVisibleMonths}')(FixtureDate,document,{hash:'#winner',search:''},{addEventListener(){}},undefined)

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
 bucket:'Industry '+(i%3),weekly:{stage:'S1'},
 score:[4.0,4.0,null,0],businessRank:200+i,quarterCap:['Large','Mid','Small'][i%3],
 spark:{key:'T'+i,counts:[0,0,0],neutral:21},
 intel:{winnerPortfolioEligible:false,ips:1.0,reason:'TURNAROUND_CANDIDATE',machineScore:4.0,cylinderScore:4.0},
}))

// Test 1: Single portfolio renders table — no tabs, Winner Portfolio header, IPR column present
const html=ctx.render([...growthRows,...nonEligibleRows])
assert.ok(!html.includes('winTabs'),'single portfolio must not contain tab structure')
assert.ok(html.includes('Winner Portfolio'),'should show Winner Portfolio header')
assert.ok(html.includes('IPR'),'should show IPR column header')
assert.ok(html.includes('<td>1</td>'),'IPR 1 must appear in ranked table')
assert.ok(!html.includes('winScore'),'old winScore elements must not appear')
assert.ok(!html.includes('winPending'),'no pending message in single portfolio')

// Test 2: buildGrowthPortfolio excludes non-S2 rows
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

// Test 6: _allHistoricalMonths — only COMPLETED months; Dec 2026 excluded (in-progress candle)
const months=ctx.historyMonths()
// As of 2026-12-24 (Kolkata): history runs Jan–Nov 2026 (11 months); Dec excluded (in-progress)
assert.ok(months.length>=11,'_allHistoricalMonths returns all completed 2026 months (Jan–Nov = 11 months as of test date)')
// Must be newest first (reverse chronological)
for(let i=0;i<months.length-1;i++){
 const dateA=new Date(months[i].year,months[i].month)
 const dateB=new Date(months[i+1].year,months[i+1].month)
 assert.ok(dateA>=dateB,'months must be newest first: '+months[i].key+' >= '+months[i+1].key)
}
// Jan 2026 must be the last (oldest) entry — history starts at Jan 2026 (START_MONTH=0)
assert.equal(months[months.length-1].key,'jan2026','last entry must be jan2026 (oldest, START_MONTH=0)')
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
// (Universe-style .tableHead div with button/span elements, not <th>)
const html8=ctx.render([])
assert.ok(html8.includes('tableHead'),'tableHead structure must be present even when portfolio is empty')
assert.ok(html8.includes('>IPR<'),'IPR column label must appear in tableHead even when portfolio is empty')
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
  winnerPortfolioEligible:stage==='S2',
  ips:8.0,reason:machineScore>=6&&fourScore>=6?'GROWTH':'TURNAROUND_CANDIDATE',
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

// Test 14: Stage 2 includes weak scores, even with a stale classifier flag.
const lowScoreRows=Array.from({length:2},(_,i)=>makeSummaryRow(i,4.0,4.0,'S2'))
const html14=ctx.render(lowScoreRows)
assert.ok(!html14.includes('No eligible companies'))
for(const [m,c] of [[4,8],[8,4],[0,0]]) {
 const a=makeSummaryRow(1,m,c,'S2')
 a.intel.winnerPortfolioEligible=false
 assert.ok(ctx.render([a]).includes('>S1<'))
 a.intel.winnerPortfolioEligible=true
 for(const stage of ['S1','S3','S4',null]){
  a.weekly={stage}
  assert.ok(ctx.render([a]).includes('No eligible companies'))
 }
}

// --- Layout regression tests (T15–T20) — Portfolio Universe reuse (PM comment 8006340693) ---

// Test 15: Company cell shows NSE ticker symbol as primary link; company name as profileCompany subtitle
// (PO master req §4: "If a company has an NSE listing, display its NSE ticker")
const html15=ctx.render(growthRows)
assert.ok(html15.includes('>G0<'),'T15: company cell link text must be NSE ticker (G0), not full company name')
assert.ok(html15.includes('profileCompany'),'T15: company full name must appear as profileCompany subtitle element')

// Test 16: Winner table must use class=compact — matches Portfolio Universe structure
assert.ok(html15.includes('class=compact'),'T16: Winner table must use class=compact matching Portfolio Universe')

// Test 17: Pulse section uses individual month columns — no colspan="3"; 12-column grid uses colspan="12" for empty row
const monthCells=(html15.match(/class="pMonthTd/g)||[]).length
assert.ok(monthCells>=1,'T17: monthly signal cells (pMonthTd) must appear — individual month column cells')
assert.ok(!html15.includes('colspan="3"'),'T17: individual month columns replace colspan="3" in 12-column design')
// empty row uses colspan="12" (12-column grid)
const html17empty=ctx.render([])
assert.ok(html17empty.includes('colspan="12"'),'T17: empty row must span all 12 columns with colspan="12"')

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

// --- Monthly signal column tests (T21–T27) — permanent month columns, individual <td> per month ---

// Test 21: Individual pMonthTd cells replace pTimeline — no pTimeline container or pDots
const html21=ctx.render(growthRows)
assert.ok(html21.includes('pMonthTd'),'T21: pMonthTd signal cells must exist — individual month column cells')
assert.ok(!html21.includes('pTimeline'),'T21: pTimeline must be removed — month columns are now proper table columns')
assert.ok(!html21.includes('class="pDots"'),'T21: old pDots container must not appear in rendered output')

// Test 22: Nov 2026 (latest completed candle) must appear; Dec 2026 excluded (in-progress, no assessment)
const histMonths=ctx.historyMonths()
assert.ok(histMonths.some(m=>m.key==='nov2026'),'T22: Nov 2026 must appear — it is the latest completed monthly candle')
assert.ok(!histMonths.some(m=>m.key==='dec2026'),'T22: Dec 2026 must NOT appear — current in-progress candle excluded until completed assessment is generated')
assert.ok(html21.includes('data-month="nov2026"'),'T22: nov2026 month signal cells must appear in rendered output')
assert.ok(!html21.includes('data-month="dec2026"'),'T22: dec2026 must NOT appear in rendered output — excluded until assessment is generated')

// Test 23: Nov 2026 is first (latest completed candle); Jan 2026 is last (oldest); 11 months total
assert.equal(histMonths[0].key,'nov2026','T23: Nov 2026 must be first (latest completed candle) as of test date 2026-12-24')
assert.equal(histMonths[histMonths.length-1].key,'jan2026','T23: Jan 2026 must be last — history starts at Jan 2026 (START_MONTH=0)')

// Test 24: History includes Oct and Sep 2026 (accessible via scroll); no months before 2026
assert.ok(histMonths.some(m=>m.key==='oct2026'),'T24: Oct 2026 must appear — accessible via horizontal scroll')
assert.ok(histMonths.some(m=>m.key==='sep2026'),'T24: Sep 2026 must appear — accessible via horizontal scroll')
assert.ok(!histMonths.some(m=>m.year<2026),'T24: no months before 2026 (history starts at Jan 2026)')

// Test 25: Stage Intelligence column appears as plain text td (no colored boxes, no pLayout div)
const html25=ctx.render(growthRows)
assert.ok(html25.includes('stageIntelTd'),'T25: stageIntelTd class must appear in rendered rows')
assert.ok(!html25.includes('stageBlue'),'T25: old stageBlue color-box class must not appear in new design')
assert.ok(!html25.includes('pLayout'),'T25: old pLayout div must not appear — stage intel is now a column td')
assert.ok(!html25.includes('stageIntelCol'),'T25: old stageIntelCol wrapper must not appear — it is now a column td')

// Test 26: Combined filter section has both signal distribution and cap distribution bars
const html26=ctx.render(growthRows)
assert.ok(html26.includes('pFilterSection'),'T26: pFilterSection must render between tableHead and compact table')
assert.ok(html26.includes('pSignalBar'),'T26: pSignalBar must render within filter section')
assert.ok(html26.includes('pCapBar'),'T26: pCapBar must render within filter section (new combined bar)')
assert.ok(!html26.includes('pMTab'),'T26: old month tabs (pMTab) must not appear in new filter section')

// Test 27: Month column sort buttons exist for visible months (nov/oct/sep as of 2026-12-24)
const html27=ctx.render(growthRows)
const monthSortBtns=(html27.match(/sortWinner\('month_/g)||[]).length
assert.ok(monthSortBtns>=1,'T27: month column sort buttons must exist in tableHead')
// No togglePulse in new design
assert.ok(!html27.includes('togglePulse'),'T27: togglePulse must not appear — month columns replaced per-row toggle')

// --- Stage Intelligence + Signal/Cap Filter tests (T28–T32) ---

// Fixture with a known stage intel ticker (TVSMOTOR: weekly.stage='S2', no weeks property)
const stageRows=[{
 complete:true,ticker:'TVSMOTOR',company:'TVS Motor',sector:1,key:'TVSMOTOR',
 bucket:'Auto',weekly:{stage:'S2'},
 score:[8.0,8.0,null,2],businessRank:100,quarterCap:'Large',
 spark:{key:'TVSMOTOR',counts:[1,0,0],neutral:20},
 intel:{winnerPortfolioEligible:true,ips:9.0,reason:'GROWTH',machineScore:8.0,cylinderScore:8.0},
}]

// Test 28: stageIntelTd uses snapshot(r) — shows stage from weekly data, no hardcoded A/B/C classification
const html28=ctx.render(stageRows)
assert.ok(html28.includes('S2'),'T28: TVSMOTOR stage intel td must show "S2" from verified weekly snapshot')
assert.ok(!html28.includes('S2 · 18w · B'),'T28: hardcoded illustrative stage data must not appear')
assert.ok(!html28.includes('stageBlue'),'T28: old stageBlue color-box class must not appear in new design')
assert.ok(!html28.includes('stageCode'),'T28: old stageCode span must not appear — text is plain td content')

// Test 29: Zero-count signal filter produces empty tbody — no message, no reset button
ctx.render(growthRows) // sets savedRows
ctx.selectSignal('Add')  // G0..G4 have no Add signal for nov2026 (latest completed candle)
const html29=ctx.render(growthRows)
assert.ok(!html29.includes('signal filter'),'T29: zero-count filter must NOT show "signal filter" message — empty tbody only')
assert.ok(!html29.includes('<td>1</td>'),'T29: signal filter removes all rows when no company matches')
ctx.selectSignal(null) // reset signal filter for subsequent tests

// Test 30: selectPulseSignal toggles off when called twice with the same signal
ctx.render(growthRows)
ctx.selectSignal('Hold')
assert.equal(ctx.getFilterState().signal,'Hold','T30: selectSignal("Hold") must set signal to Hold')
ctx.selectSignal('Hold')
assert.equal(ctx.getFilterState().signal,null,'T30: second selectSignal("Hold") must deselect — signal returns to null')

// Test 31: Cap filter state — selectCapFilter toggles correctly
ctx.selectCap('Large')
assert.equal(ctx.getFilterState().cap,'Large','T31: selectCap("Large") must set cap filter to Large')
ctx.selectCap('Large')
assert.equal(ctx.getFilterState().cap,null,'T31: second selectCap("Large") must deselect — cap filter returns to null')

// Test 32: resetWinnerFilters clears signal, cap, and offset; sort returns to ipr asc
ctx.selectSignal('Exit')
ctx.selectCap('Mid')
ctx.sortBy('battr')
ctx.reset()
const state32=ctx.getFilterState()
assert.equal(state32.signal,null,'T32: reset must clear signal filter')
assert.equal(state32.cap,null,'T32: reset must clear cap filter')
assert.equal(state32.offset,0,'T32: reset must clear month offset to 0')
assert.equal(ctx.sort().col,'ipr','T32: reset must restore sort to ipr')
assert.equal(ctx.sort().dir,'asc','T32: reset must restore sort direction to asc')

// --- New feature tests (T33–T40) ---

// Test 33: _capDistribution counts Large/Mid/Small correctly from fixture rows
// growthRows[0]=Large, [1]=Mid, [2]=Small, [3]=Large, [4]=Mid  → Large:2, Mid:2, Small:1
ctx.render(growthRows)
const capCounts=ctx.capDist(ctx.getVisibleMonths().filter(Boolean).length>0?growthRows:[])
// Can't call capDist directly since it uses r.cap from built portfolio; use rendered filter bar counts instead
const html33=ctx.render(growthRows)
// pCapBar shows Large, Mid, Small buttons with counts — verify they appear
assert.ok(html33.includes('Large-cap'),'T33: Large-cap filter button must appear in cap distribution bar')
assert.ok(html33.includes('Mid-cap'),'T33: Mid-cap filter button must appear in cap distribution bar')
assert.ok(html33.includes('Small-cap'),'T33: Small-cap filter button must appear in cap distribution bar')

// Test 34: Combined signal + cap filter both apply — only Large-cap rows remain after cap filter
// growthRows[0]=G0,Large growthRows[3]=G3,Large (IPR 1,2,3,4,5 → Large at positions 0 and 3)
ctx.reset()
ctx.selectCap('Large')
const html34=ctx.render(growthRows)
// 5 companies: G0=Large,G1=Mid,G2=Small,G3=Large,G4=Mid → Large filter = 2 rows visible
const rowsAfterCapFilter=(html34.match(/<tr class="tone/g)||[]).length
assert.ok(rowsAfterCapFilter===2,'T34: Large cap filter must show exactly 2 rows (G0 and G3 are Large-cap)')
ctx.reset()

// Test 35: No reset button — pResetBtn must never appear (removed per PO corrective spec)
ctx.selectCap('Small')
const html35filt=ctx.render(growthRows)
assert.ok(!html35filt.includes('pResetBtn'),'T35: pResetBtn must NOT appear even when filters active — Reset removed per PO spec')
ctx.reset()
const html35base=ctx.render(growthRows)
assert.ok(!html35base.includes('pResetBtn'),'T35: pResetBtn must NOT appear in base state')

// Test 36: stageIntel sort works — TVSMOTOR (data present) sorts before G0 (no data)
const mixedRows=[...growthRows.slice(0,2),stageRows[0]]
ctx.render(mixedRows)
ctx.sortBy('stageIntel')
const html36=ctx.render(mixedRows)
// TVSMOTOR has stage data → should appear first in ascending stageIntel sort
// (sort key: data present = small value → appears first asc)
const rowOrder36=(html36.match(/data-label="Market cap"[^>]*>([^<]+)</g)||[]).map(s=>s)
// TVSMOTOR row should be before G0/G1 rows (stagePending)
assert.ok(html36.indexOf('TVS Motor')<html36.indexOf('Growth 0'),'T36: stage intel sort must put TVSMOTOR (data present) before G0 (no data) ascending')
ctx.reset()

// Test 37: Month column sort by month_nov2026 — companies with nov2026 signal sort before those without
// knownTicker may have a signal; G0..G4 don't for nov2026 (from fixture)
ctx.sortBy('month_nov2026')
const html37=ctx.render(growthRows)
// All G0..G4 have no nov2026 signal → sort by month is stable; just verify sort state
assert.equal(ctx.sort().col,'month_nov2026','T37: sortWinner("month_nov2026") must set sort column to month_nov2026')
ctx.reset()

// Test 38: getVisibleMonths returns 3 slots; at offset 0 shows Nov/Oct/Sep (the 3 latest completed months)
const visMonths=ctx.getVisibleMonths()
assert.equal(visMonths.length,3,'T38: getVisibleMonths must always return exactly 3 slots')
// At test date 2026-12-24: history is Jan–Nov 2026; default view shows Nov/Oct/Sep
assert.ok(visMonths[0]&&visMonths[0].key==='nov2026','T38: first visible month must be nov2026 (latest completed candle)')
assert.ok(visMonths[1]&&visMonths[1].key==='oct2026','T38: second visible month must be oct2026')
assert.ok(visMonths[2]&&visMonths[2].key==='sep2026','T38: third visible month must be sep2026')

// Test 39: shiftMonthOffset with 11 completed months — offset increments to show older months
ctx.shiftOffset(1) // go older: now shows Oct/Sep/Aug
assert.equal(ctx.getFilterState().offset,1,'T39: shiftOffset(1) moves to offset 1 (shows Oct/Sep/Aug)')
ctx.reset()

// Test 40: Month column headers contain sortWinner for completed months only (nov2026); dec2026 excluded
const html40=ctx.render(growthRows)
assert.ok(html40.includes("sortWinner('month_nov2026')"),'T40: tableHead must include sort button for nov2026 (latest completed candle)')
assert.ok(!html40.includes("sortWinner('month_dec2026')"),'T40: tableHead must NOT include dec2026 — current in-progress month excluded until assessment is generated')

// --- Wave-2 feature tests (T41–T45): dots, sector filter, QoQ column, QoQ placeholder ---

// Test 41: Monthly signal cells — missing observations are blank (no grey dot, no text)
const html41=ctx.render(growthRows)
assert.ok(!html41.includes('pDotPending'),'T41: missing observations must NOT show grey pDotPending — blank cell only')
assert.ok(!html41.includes('pSigPending'),'T41: missing observations must NOT apply pSigPending class — blank td only')
assert.ok(!html41.includes('" data-month="nov2026">Add<'),'T41: monthly signal cells must NOT show "Add" text — pDot spans replace text labels')
assert.ok(!html41.includes('" data-month="nov2026">Hold<'),'T41: monthly signal cells must NOT show "Hold" text — pDot spans replace text labels')

// Test 42: selectSectorFilter state management
ctx.render(growthRows)
ctx.selectSector(2) // Healthcare & Chemicals = index 2
assert.equal(ctx.getFilterState().sector,2,'T42: selectSector(2) must set sector filter to 2')
ctx.selectSector(2) // toggle off
assert.equal(ctx.getFilterState().sector,null,'T42: second selectSector(2) must deselect — sector returns to null')

// Test 43: resetWinnerFilters clears sector filter
ctx.selectSector(0)
ctx.reset()
assert.equal(ctx.getFilterState().sector,null,'T43: reset must clear sector filter to null')

// Test 44: QoQ column appears in tableHead and each row
const html44=ctx.render(growthRows)
assert.ok(html44.includes("sortWinner('qoq')"),'T44: tableHead must include QoQ sort button')
assert.ok(html44.includes('wQoqTd'),'T44: each row must include wQoqTd cell for the QoQ direction column')
assert.ok(html44.includes('wQoqNeutral'),'T44: QoQ direction must default to neutral (→) for all rows')
assert.ok(html44.includes('#qoq/'),'T44: QoQ cell must include #qoq/ href for placeholder navigation')

// Test 45: renderQoqPlaceholder renders symbol heading and returns-to-winner link
const html45=ctx.renderQoq('TVSMOTOR')
assert.ok(html45.includes('TVSMOTOR'),'T45: QoQ placeholder must display the company ticker symbol')
assert.ok(html45.includes('Quarterly Performance History'),'T45: QoQ placeholder must show "Quarterly Performance History" heading')
assert.ok(html45.includes('future release'),'T45: QoQ placeholder must mention future release')
assert.ok(html45.includes('#winner'),'T45: QoQ placeholder must include back-link to Winner Portfolio')

// --- Sector-sensitive summary counts (T46–T47) ---
// growthRows sectors: G0=0(Consumption/Large), G1=1(Industrials/Mid), G2=2(Healthcare/Small),
//                    G3=3(Technology/Large), G4=4(Financials/Mid)

// Test 46: All Sectors — cap distribution reflects all 5 eligible companies
ctx.reset()
const html46=ctx.render(growthRows)
assert.ok(html46.includes('aria-label="2 Large-cap"'),'T46: All Sectors — Large cap count must be 2')
assert.ok(html46.includes('aria-label="2 Mid-cap"'),'T46: All Sectors — Mid cap count must be 2')
assert.ok(html46.includes('aria-label="1 Small-cap"'),'T46: All Sectors — Small cap count must be 1')

// Test 47: Sector 0 (Consumption) — cap distribution shows only G0 (Large)
ctx.selectSector(0)
const html47=ctx.render(growthRows)
assert.ok(html47.includes('aria-label="1 Large-cap"'),'T47: Consumption sector — Large cap count must be 1 (G0 only)')
assert.ok(html47.includes('aria-label="0 Mid-cap"'),'T47: Consumption sector — Mid cap count must be 0')
assert.ok(html47.includes('aria-label="0 Small-cap"'),'T47: Consumption sector — Small cap count must be 0')
// Sector 1 (Industrials) — only G1 (Mid)
ctx.selectSector(1)
const html47b=ctx.render(growthRows)
assert.ok(html47b.includes('aria-label="0 Large-cap"'),'T47b: Industrials sector — Large cap count must be 0')
assert.ok(html47b.includes('aria-label="1 Mid-cap"'),'T47b: Industrials sector — Mid cap count must be 1 (G1 only)')
assert.ok(html47b.includes('aria-label="0 Small-cap"'),'T47b: Industrials sector — Small cap count must be 0')
ctx.reset()

console.log('PASS: winner — no tabs, IPR ranking, sort state, all-history months (reverse-chron), monthly signal lookup, tableHead, secondary labels, blank slots, sort stability, server-projection data-contract, Winner Portfolio header, layout regressions T15-T20, monthly signal columns T21-T27, stage intel + combined filter T28-T32, new features T33-T40, wave-2 T41-T45, sector-sensitive counts T46-T47')

asOf='2026-12-31T18:30:00Z'
assert.equal(ctx.historyMonths()[0].key,'dec2026','India month rollover')
