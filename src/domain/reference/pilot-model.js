function pilotModel(key,r=pilotReports[key]){
 const machine=machineContributions(r.machine)
 const engine=r.cylinders.map(([existing,future])=>[existing*.3,future*.2])
 const sum=n=>n.reduce((u,v)=>u+v,0)
 const plugs=machineMap.flatMap(([c,title],i)=>r.plugs[c]?[{c,title,meaning:['action-v2','m-v1','c-v1','h-v1','i-v1','n-v1'].includes(r.plugs[c][3]?.framework)?actionDefinitions[c]:r.bucket==='Private Sector Banking'?bankMeaning[i]:plugMeaning[i],data:[verdict(r.plugs[c][0]),...r.plugs[c].slice(1)]}]:[])
 return {r,plugs,machine,engine,m:sum(machine),f:r.format?cylinderScore(r.cylinders):sum(engine.flat()),live:plugs.filter(o=>o.data[0]==='Live').length}
}
function pilotKey(v){
 const key=normalize(v?.research?.ticker||v?.ticker||'')
 return (v?.format==='TTI-V1'||v?.date==='2026-12-15'&&frozen.includes(key))&&Object.hasOwn(pilotReports,key)?key:''
}
