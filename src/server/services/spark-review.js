// Evidence corrections are scoped to three codes on one signed-in user's report.
// Archive the complete prior revision, including any reference supplements.
async function reviewAction(env,user,query,patch){
 const nReview=patch.operation==='reviewN1to3', iReview=patch.operation==='reviewI1to3', hReview=patch.operation==='reviewH1to3', cReview=patch.operation==='reviewC1to3', mReview=patch.operation==='reviewM1to3', ticker=norm(query), codes=nReview?['N1','N2','N3']:iReview?['I1','I2','I3']:hReview?['H1','H2','H3']:cReview?['C1','C2','C3']:mReview?['M1','M2','M3']:['A1','A2','A3'], b=env.BUCKET
 const prior=await previous(env,user,ticker), view=reviewModel(prior)||{plugs:prior.actionReview?.plugs||{},sources:prior.actionReview?.sources||{}}
 if(!view||norm(prior.research?.ticker||prior.ticker)!==ticker||prior.date!==patch.priorDate||
    (sparkSnapshot(prior).period||((/Q2 FY27/.test(prior.research?.scope)||(["HEROMOTOCO","ATHERENERG"].includes(ticker)&&prior.date==="2026-12-15"))?"Q2 FY 2027":""))!==patch.period||patch.period!=='Q2 FY 2027'||!/^\d{4}-\d\d-\d\d$/.test(patch.date))throw Error('Check ticker and version')
 if((nReview||iReview||cReview||hReview||mReview)&&(prior.format!==standard||!(await readSelection(env,user))?.universe.includes(ticker)))throw Error('Outside research set')
 const updated=structuredClone(prior)
 const target=prior.format===standard?updated:pilotKey(prior)?(updated.sparkSupplement??={plugs:{},sources:{}}):(updated.actionReview??={period:patch.period,plugs:{},sources:{}})
 const ids=new Set([...Object.keys(view.sources),'s','d','b'])
 for(const [id,src] of Object.entries(patch.sources||{})){
  if(ids.has(id)||!/^[a-z]$/.test(id)||!Array.isArray(src)||src.length!==2||!str(src[0])||!/^https:\/\//.test(src[1]))throw Error('Check link '+id)
  ids.add(id);target.sources[id]=src
 }
 for(const code of codes){
  const v=patch.plugs[code]
  if(JSON.stringify(view.plugs[code]||null)!==JSON.stringify(patch.before[code]))throw Error('Refresh '+code)
  if(!Array.isArray(v)||v.length!==3||!['Live','Adverse','Watch','Neutral'].includes(v[0])||
     typeof v[1]!=='string'||v[1].length>1400||![3,4].includes(v[1].split('|').length)||v[1].split('|').some(s=>s.trim().length<8)||
     !/^[a-z]+$/.test(v[2])||![...v[2]].every(i=>ids.has(i)))throw Error('Check evidence '+code)
  if(mReview&&JSON.stringify(view.plugs[code].slice(0,3))===JSON.stringify(v))continue
  if((nReview||iReview||cReview||hReview)&&v[1].split('|').length!==4)throw Error('Expected four review points')
  target.plugs[code]=[...v,(nReview||iReview||hReview||cReview)?{framework:nReview?'n-v1':iReview?'i-v1':hReview?'h-v1':'c-v1',reviewed:patch.date,previous:view.plugs[code][0]}:mReview?{framework:'m-v1',reviewed:patch.date,previous:view.plugs[code][0]}:{framework:'action-v2',reviewed:patch.date,previous:view.plugs[code]?.[3]?.previous||verdict(view.plugs[code]?.[0]||sparkSnapshot(prior).rows.find(r=>r.code===code)?.status)||'Not Assessed'}]
 }
 return archiveAndReplace(env,user,ticker,prior,updated)
}
