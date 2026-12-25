import {actionLabels,actionStages} from './rule-catalog.mjs'
// A narrow, pure assessment change. No storage, ranking or UI dependencies.
// Keep persisted row order and score weights unchanged.
export const machineDimensions=['M','A','C','H','I','N','E']
export function machineRevision(prior,{dimension,period,priorDate,before,rating,comment,sourceIds,sources={}}){
 const index=machineDimensions.indexOf(dimension)
 if(prior?.format!=='TTI-V1'||index<0||prior.machine?.length!==7)throw Error('A complete TTI-V1 report is required')
 if(prior.period!==period||prior.date!==priorDate||JSON.stringify(prior.machine[index])!==JSON.stringify(before))throw Error('Assessment changed; refresh the dimension')
 if(!Number.isInteger(rating)||rating<0||rating>5)throw Error('Rating must be an integer from 0 to 5')
 if(typeof comment!=='string'||comment.length>1400||/[<>]/.test(comment)||![3,4].includes(comment.split('|').length)||comment.split('|').some(s=>s.trim().length<8))throw Error('Provide three or four concise evidence points separated by |')
 if(dimension==='A')validateAction(rating,comment,prior.weekly?.stage)
 if(!sources||typeof sources!=='object'||Array.isArray(sources))throw Error('Invalid sources')
 const updated=structuredClone(prior)
 for(const [id,src] of Object.entries(sources)){
  if(!/^[a-z]$/.test(id)||Object.hasOwn(updated.sources,id)||!Array.isArray(src)||src.length!==2||typeof src[0]!=='string'||!src[0].trim()||typeof src[1]!=='string'||!/^https:\/\//.test(src[1]))throw Error('Invalid or existing source '+id)
  updated.sources[id]=src
 }
 if(typeof sourceIds!=='string'||!/^[a-z]+$/.test(sourceIds)||![...sourceIds].every(id=>Object.hasOwn(updated.sources,id)))throw Error('Reference valid source IDs')
 updated.machine[index]=[rating,comment,sourceIds]
 return updated
}

// Keep the component scores inside the evidence string so legacy rows remain readable.
export function actionScore(market,ownership,management){
 const scores=[market,ownership,management]
 if(!scores.every(n=>Number.isInteger(n)&&n>=0&&n<=5))throw Error('Action needs three supported integer scores from 0 to 5')
 return Math.round((market+ownership+management)/3)
}

export function validateAction(rating,comment,stage){
 const points=comment.split('|')
 const expected=actionStages.find((_,i)=>stage==='S'+(i+1))
 if(points.length!==3||!expected||!points[0].includes(expected)||
    /\b(?:stage|S[1-4]|shaktimaan|AT dashboard)\b/i.test(comment.replace(expected,''))||
    /[<>\r\n]/.test(comment))throw Error('Action requires three comments and the recorded weekly stage in Market')
 const scores=actionLabels.map((label,i)=>{
  const point=points[i].trim()
  const match=point.match(/^(\w+): (.{12,300}\.) \(([0-5])\/5\)$/)
  if(!match||match[1]!==label||/\b(?:Market|Ownership|Management):|\(\d+\/5\)/.test(match[2]))
   throw Error('Action requires '+label+': a complete evidence sentence. (n/5)')
  return Number(match[3])
 })
 if(actionScore(...scores)!==rating)throw Error('Action rating must equal the rounded mean')
}
