import fs from 'node:fs'
import assert from 'node:assert/strict'
const read=f=>fs.readFileSync('src/ui/company/'+f,'utf8')
const pilot=read('detail-view.js')
const {companySummary,gmmContext,reviewQuestions,bullets}=new Function('const esc=String;'+read('company-context.js')+pilot.slice(pilot.indexOf('function hospitalSummary'),pilot.indexOf('function pilotDisplay'))+'; return {companySummary,gmmContext,reviewQuestions,bullets:(r,t,id)=>{'+pilot.slice(pilot.indexOf(' function bullets'),pilot.indexOf(' const rows=name'))+';return bullets(t,id)}}')()
const g={ticker:'GMMPFAUDLR',period:'Q2 FY 2027',date:'2026-12-18',metrics:'Sales +18% YoY · EBITDA 10.3% · FY26 ROCE 13.6%',facts:{}}
for(const key of [g.ticker,'APARINDS','RPEL','MACPOWER','NEW'])assert.doesNotMatch(companySummary({...g,ticker:key},key),/Occupancy|ARPOB|Hospital EBITDA/)
assert.match(companySummary(g,g.ticker),/₹2,446/)
assert.match(companySummary({metrics:'70% · ₹24000 · 15%'},'NH'),/occupancy/)
assert.match(bullets(g,'Backlog 2446 up 14% | Revenue +18% YoY','X0'),/September/)
assert.equal(Object.keys(gmmContext).length,36)
assert.deepEqual(Object.keys(reviewQuestions).sort(),Object.keys(gmmContext).sort())
assert.doesNotMatch(bullets({...g,ticker:'APARINDS'},'Sales rose','X0'),/GMM/)
