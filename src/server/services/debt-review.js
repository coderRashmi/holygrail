async function normalizeDebt(env,user,lock,{ticker,before,period,priorDate,review}){
 if(!lock?.universe.includes(ticker)||norm(ticker)!==ticker)throw Error('Outside selection')
 const prior=await previous(env,user,ticker)
 if(prior.format!==standard||norm(prior.ticker)!==ticker||prior.period!==period||prior.date!==priorDate||
    prior.bucket==='Private Sector Banking'||exchangeGrouping(prior).sector==='Financials'||JSON.stringify(prior.cylinders[3])!==JSON.stringify(before))throw Error('Refresh report')
 if(period!=='Q2 FY 2027')throw Error('Review period')
 if(typeof review.reason!=='string'||review.reason.length<20||review.reason.length>600||/[<>]/.test(review.reason))throw Error('Check explanation')
 const updated=structuredClone(prior), pair=debtPair(review)
 updated.cylinders[3]=[...pair,...before.slice(2)]
 updated.debtReview={...review,version:1,reviewed:'2026-12-20'}
 updated.note=prior.note.split('. ').filter(s=>!(/^(Numerical debt-reduction triggers requested for BEL|Zero means no incremental loan savings|Debt triggers scored zero|No material funded debt at September so debt reduction excluded|No separate funded borrowings, so the engine excludes debt reduction|Lease-only debt excluded and the other three cylinders scaled|Debt reduction excluded under the zero-funded-debt rule|Gross borrowings are immaterial, so the other three cylinders scale|Debt reduction is N\/A because funded borrowing is zero)/i.test(s))).join('. ')
 if(JSON.stringify(prior)!==JSON.stringify(updated))await archiveAndReplace(env,user,ticker,prior,updated)
 return {ticker,pair,score:cylinderScore(updated.cylinders)}
}
