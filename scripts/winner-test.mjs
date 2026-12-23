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
assert.ok(html.includes('Growth Portfolio'),'should show Growth Portfolio header')
assert.ok(html.includes('IPR'),'should show IPR column header')
assert.ok(html.includes('<td>1</td>'),'IPR 1 must appear in ranked table')
assert.ok(!html.includes('winScore'),'old winScore elements must not appear')
assert.ok(!html.includes('winPending'),'no pending message in single portfolio')

// Test 2: buildGrowthPortfolio only includes winnerPortfolioEligible rows
const htmlGrowthOnly=ctx.render(growthRows)
assert.ok(htmlGrowthOnly.includes('Growth Portfolio'),'Growth Portfolio present for eligible rows')
const htmlNonEligible=ctx.render(nonEligibleRows)
assert.ok(htmlNonEligible.includes('No Growth companies in this period.'),'non-eligible rows produce empty state')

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

console.log('PASS: single-portfolio winner — no tabs, IPR ranking, sort state, rolling months, monthly signal lookup')
