const selectionPath=user=>'research-selection/'+encodeURIComponent(user)+'/Q2FY27.json'
async function readSelection(env,user){
 const obj=await env.BUCKET.get(selectionPath(user))
 return obj?obj.json():null
}
async function freezeSelection(env,user,{operation,universe,super20,winners,ranked}){
 if(!user||operation!=='freeze53')throw Error('Check review')
 for(const [keys,size,pool] of [[universe,53,universe],[super20,20,universe],[ranked,46,universe],[winners,14,ranked]]){
  if(!Array.isArray(keys)||keys.length!==size||new Set(keys).size!==size||!keys.every(k=>typeof k==='string'&&norm(k)===k&&k&&pool.includes(k)))throw Error('Check selection')
 }
 await env.BUCKET.put(selectionPath(user),JSON.stringify({universe,super20,winners,ranked}),{onlyIf:{etagDoesNotMatch:'*'}})
 return readSelection(env,user)
}
