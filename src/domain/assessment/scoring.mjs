import { pilotWeights } from './rule-catalog.mjs'

// All calculation functions are pure and can be tested independently of storage/UI.
export function machineContributions(rows, weights=pilotWeights){
 return rows.map(([rating],i)=>rating*weights[i]/50)
}
export function machineTotal(rows,weights=pilotWeights){
 return rows.reduce((sum,[rating],i)=>sum+rating*weights[i],0)/50
}
export function businessTotal(rows,rubric){
 return rows.reduce((sum,[choice],i)=>sum+rubric[i][2][choice-1][1],0)
}
export function cylinderScore(rows){
 const active=rows.filter(([a])=>a!==null).length
 return rows.reduce((n,[a,b])=>a===null?n:n+3*a+2*b,0)*4/(10*active)
}
export function verdict(s){return ['Both','Upcoming','Emerging'].includes(s)?'Watch':['Inactive','Expired','Unverified'].includes(s)?'Neutral':s}
// The same balance-sheet test applies across non-bank sectors.
export function debtPair({basis,start,end,outlook}){
 if(basis==='immaterial')return [5,5]
 if(!Number.isInteger(outlook)||outlook<0||outlook>4)throw Error('Check outlook')
 if(basis==='limited')return [0,outlook]
 if(!['gross','net','reported'].includes(basis)||![start,end].every(Number.isFinite)||start<0||end<=0)throw Error('Check debt comparison')
 const delta=start?Math.round((end-start)*1e6/start)/1e4:Infinity
 if(delta>=15)return [0,0]
 return [delta<=-15?4:delta<=-5?3:delta<5?2:1,outlook]
}
