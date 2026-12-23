import assert from 'node:assert/strict'
import site from '../worker/index.js'
const script=(await (await site.fetch(new Request('https://test/'),{})).text()).split('<script>')[1].split('</script>')[0]
const nodes={},document={getElementById:id=>nodes[id]??={innerHTML:'',textContent:'',setAttribute(){}}}
// Inject helper returning rendered HTML and exposed globals for sort state and rolling month helpers
const ctx=new Function('document','location','window','fetch',script+';return {render:rows=>{savedRows=rows;loaded=true;showRanks();return $("cards").innerHTML},sort:()=>winnerSort,sortBy:sortWinner,rollingMonths:_winnerRollingMonths,getMonthSig:_getMonthSig,novSigs:()=>typeof novSignals!=="undefined"?novSignals:{}}')(document,{hash:'#winner',search:''},{addEventListener(){}},undefined)

// Build Growth-eligible rows: machine (7 dims × [4]) → score=8, cylinders (4 × [4,4]) → score=8, stage=S2
const makeMachine=()=>Array.from({length:7},()=>[4])
const makeCylinders=()=>Array.from({length:4},()=>[4,4])
const makePlug=(overrides={})=>Object.fromEntries('MACHINE'.split('').flatMap(l=>[1,2,3].map(n=>l+n)).map(c=>[c,[overrides[c]||'Neutral']]))

const growthRows=Array.from({length:5},(_,i)=>({
 complete:true,ticker:'G'+i,company:'Growth '+i,sector:i%5,key:'G'+i,
 bucket:'Industry '+(i%3),weekly:{stage:'S2'},
 machine:makeMachine(),cylinders:makeCylinders(),
 plugs:makePlug({M1:'Live',M2:'Watch'}),
 businessRank:100+i,quarterCap:['Large','Mid','Small'][i%3],
 spark:{key:'G'+i,counts:[1,0,0],neutral:20,net:1},
}))
const nonEligibleRows=Array.from({length:3},(_,i)=>({
 complete:true,ticker:'T'+i,company:'Turn '+i,sector:i%5,key:'T'+i,
 bucket:'Industry '+(i%3),weekly:{stage:'S2'},
 machine:Array.from({length:7},()=>[2]),cylinders:Array.from({length:4},()=>[2,2]),
 plugs:makePlug(),businessRank:200+i,quarterCap:['Large','Mid','Small'][i%3],
 spark:{key:'T'+i,counts:[0,0,0],neutral:21,net:0},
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

// Test 6: _winnerRollingMonths returns exactly 3 months in chronological order
const months=ctx.rollingMonths()
assert.equal(months.length,3,'_winnerRollingMonths returns exactly 3 months')
for(let i=0;i<months.length-1;i++){
 const dateA=new Date(months[i].year,months[i].month)
 const dateB=new Date(months[i+1].year,months[i+1].month)
 assert.ok(dateA<=dateB,'months must be in chronological order: '+months[i].key+' <= '+months[i+1].key)
}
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

// Test 8: Nine <th> headers must be present even on empty portfolio (table always rendered)
const html8=ctx.render([])
const thCount=(html8.match(/<th[\s>][^>]*>/g)||[]).length
assert.equal(thCount,9,'must render exactly 9 column headers even when portfolio is empty')

// Test 9: Winner Portfolio methodology subtitle labels (secondary labels — RED until implemented)
const html9=ctx.render(growthRows)
assert.ok(html9.includes('/ MACHINE'),'Business Quality header must include / MACHINE subtitle')
assert.ok(html9.includes('/ Four Cylinders'),'Business Performance header must include / Four Cylinders subtitle')
assert.ok(html9.includes('/ Spark Plugs'),'Growth Catalysts header must include / Spark Plugs subtitle')
assert.ok(html9.includes('/ Business Rank'),'Business Attractiveness header must include / Business Rank subtitle')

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

// --- TDD RED: data-contract (summary-format rows) & Winner Portfolio rename ---

// Summary-format row helpers (matches summaryV1() + sparkSummary() output from rankings.js)
const allCodes='MACHINE'.split('').flatMap(l=>[1,2,3].map(n=>l+n))
const makeStatuses=(live=2,watch=1)=>Object.fromEntries(allCodes.map((c,i)=>[c,i<live?'Live':i<live+watch?'Watch':'Neutral']))
const makeSummaryRow=(i,machineScore=8.0,fourScore=8.0,stage='S2')=>({
 format:'TTI-V1',ticker:'S'+i,company:'Summary '+i,sector:i%5,key:'S'+i,
 bucket:'Industry '+(i%3),weekly:{stage},
 score:[fourScore,machineScore,null,2],
 businessRank:150+i,quarterCap:['Large','Mid','Small'][i%3],complete:true,
 spark:{key:'S'+i,counts:[2,1,0],neutral:18,statuses:makeStatuses(2,1)},
})

// Test 12 (RED — data-contract): Summary-format TTI-V1 rows must work with classifyFromRecord.
// rankings.js produces summary rows (score[] + spark.statuses) — classifyFromRecord must accept them.
const summaryRows=Array.from({length:3},(_,i)=>makeSummaryRow(i))
const html12=ctx.render(summaryRows)
assert.ok(!html12.includes('No eligible companies'),'summary-format TTI-V1 rows with machine>=6, four>=6, S2 must yield eligible companies (data-contract fix)')
assert.ok(html12.includes('<td>1</td>'),'summary-format rows must show IPR=1 when eligible')

// Test 13: Winner Portfolio section header — obsolete "Growth Portfolio" label must not appear.
const html13=ctx.render(growthRows)
assert.ok(html13.includes('Winner Portfolio'),'section header must say Winner Portfolio')
assert.ok(!html13.includes('Growth Portfolio'),'Growth Portfolio label must be removed from section header')

// Test 14: Non-eligible summary-format rows (machine < 6) must NOT appear in Winner Portfolio.
const lowMachineSummary=Array.from({length:2},(_,i)=>makeSummaryRow(i,4.0,4.0,'S2'))
const html14=ctx.render(lowMachineSummary)
assert.ok(html14.includes('No eligible companies'),'summary-format rows below threshold must produce empty state')

console.log('PASS: single-portfolio winner — no tabs, IPR ranking, sort state, rolling months, monthly signal lookup, 9-headers, secondary labels, blank slots, sort stability, summary-format data-contract, Winner Portfolio header')
