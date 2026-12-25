// Read and write only one MACHINE dimension. Complete reports stay in their
// existing storage format; the original revision is archived before replacement.
async function readMachineDimension(env,user,ticker,dimension){
 const prior=await previous(env,user,ticker),index=machineDimensions.indexOf(dimension)
 if(prior?.format!==standard||norm(prior.ticker)!==norm(ticker)||prior.machine?.length!==7||index<0)throw Error('A complete TTI-V1 report and valid dimension are required')
 return {company:prior.company,...(dimension==='A'?{weekly:prior.weekly}:{}),ticker:prior.ticker,dimension,period:prior.period,priorDate:prior.date,before:prior.machine[index],sources:prior.sources,machineScore:machineTotal(prior.machine)}
}
async function updateMachineDimension(env,user,args){
 const ticker=norm(args.company),prior=await previous(env,user,ticker)
 if(norm(prior.ticker)!==ticker)throw Error('Use the stored ticker')
 if(args.dimension==='A'&&args.beforeWeekly!==undefined&&JSON.stringify(args.beforeWeekly)!==JSON.stringify(prior.weekly))throw Error('Weekly evidence changed; refresh Action')
 const updated=machineRevision(prior,args)
 const index=machineDimensions.indexOf(args.dimension)
 const changed=Object.keys(args.sources||{}).length>0||JSON.stringify(updated.machine[index])!==JSON.stringify(prior.machine[index])
 if(changed)await archiveAndReplace(env,user,ticker,prior,updated,args.dimension==='A'&&env.stagingActionAliases===true)
 return {ticker,changed,dimension:args.dimension,previousScore:machineTotal(prior.machine),machineScore:machineTotal(updated.machine),row:updated.machine[index]}
}
