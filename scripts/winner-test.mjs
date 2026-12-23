import assert from 'node:assert/strict'
import site from '../worker/index.js'
const script=(await (await site.fetch(new Request('https://test/'),{})).text()).split('<script>')[1].split('</script>')[0]
const nodes={},document={getElementById:id=>nodes[id]??={innerHTML:'',textContent:'',setAttribute(){}}}
// Inject helper returning rendered HTML and exposed globals for tab/sort state
const ctx=new Function('document','location','window','fetch',script+';return {render:rows=>{savedRows=rows;loaded=true;showRanks();return $("cards").innerHTML},tab:()=>winnerTab,switchTab:switchWinnerTab,sort:()=>winnerSort,sortBy:sortWinner}')(document,{hash:'#winner',search:''},{addEventListener(){}},undefined)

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
const turnaroundRows=Array.from({length:3},(_,i)=>({
 complete:true,ticker:'T'+i,company:'Turn '+i,sector:i%5,key:'T'+i,
 bucket:'Industry '+(i%3),weekly:{stage:'S2'},
 machine:Array.from({length:7},()=>[2]),cylinders:Array.from({length:4},()=>[2,2]),
 plugs:makePlug(),businessRank:200+i,quarterCap:['Large','Mid','Small'][i%3],
 spark:{key:'T'+i,counts:[0,0,0],neutral:21,net:0},
}))

// Test 1: Growth tab renders table with IPR and correct header structure
const html=ctx.render([...growthRows,...turnaroundRows])
assert.ok(html.includes('winTabs'),'should contain tab structure')
assert.ok(html.includes('Growth Portfolio'),'should show Growth Portfolio header')
assert.ok(html.includes('IPR'),'should show IPR column header')
assert.ok(html.includes('<td>1</td>'),'IPR 1 must appear in ranked table')
assert.ok(!html.includes('winScore'),'old winScore elements must not appear')
assert.ok(ctx.tab()==='Growth','default tab is Growth')

// Test 2: Turnaround tab shows pending message
ctx.switchTab('Turnaround')
const html2=ctx.render([...growthRows,...turnaroundRows])
assert.ok(html2.includes('winPending'),'Turnaround tab must show pending message')
assert.ok(html2.includes('winTabs'),'Turnaround tab must still show tabs')
ctx.switchTab('Growth')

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

// Test 5: Non-eligible rows (TurnaroundCandidate) do not appear in Growth tab
ctx.switchTab('Growth')
const html5=ctx.render(turnaroundRows)
assert.ok(!html5.includes('<td>1</td>'),'no IPR 1 when only Turnaround rows')
assert.ok(html5.includes('No Growth companies in this period.'),'should show no-companies message')

console.log('PASS: two-bucket winner portfolio — tabs, IPR ranking, sort state, pending message, empty-state handling')
