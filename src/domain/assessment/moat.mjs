import {pilotWeights} from './rule-catalog.mjs'
import {machineTotal} from './scoring.mjs'

// Evidence review is a human input. No bonus for industry growth or raw ROCE.
export function moatRating({existence,persistence,barrier,resilience}){
 if(existence==null)return null
 if(![0,1,2].includes(existence))throw Error('Existence must be 0, 1 or 2')
 if(existence<2)return existence
 const tests=[persistence,barrier,resilience]
 if(tests.some(v=>v==null))return null
 if(tests.some(v=>typeof v!=='boolean'))throw Error('Use true, false or null for each durability test')
 return 2+tests.filter(Boolean).length
}

export function previewMoat(rows,review){
 if(rows?.length!==7||!rows.every(row=>Array.isArray(row)&&Number.isInteger(row[0])&&row[0]>=0&&row[0]<=5))
  throw Error('Expected seven MACHINE rows rated 0–5')
 const rating=moatRating(review)
 const current=machineTotal(rows)
 if(rating===null)return {current,status:'Pending'}
 const revised=rows.map((row,i)=>i===2?[rating]:row)
 const weights=pilotWeights.map((w,i)=>i===2?20:w*80/(100-pilotWeights[2]))
 return {current,rating,status:['Absent','Unproven','Thin','Moderate','Strong','Durable'][rating],
  revisedAtCurrentWeights:machineTotal(revised),previewAt20Percent:machineTotal(revised,weights)}
}
