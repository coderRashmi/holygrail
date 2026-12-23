import {machineTotal} from '../domain/assessment/scoring.mjs'
import {validateAction} from '../domain/assessment/machine-revision.mjs'

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const norm=value=>value.toUpperCase().replace(/[^A-Z0-9]/g,'')
export async function actionAudit(store,key){
 const lock=await (await store.get('research-selection/owner/Q2FY27.json'))?.json()
 if(!/^[A-Z0-9]{1,30}$/.test(key)||!lock?.universe?.includes(key))throw Error('Unknown ticker')
 const data=await (await store.get('owner/'+key+'.json')).json()
 if(norm(data.ticker)!==key)throw Error('Ticker mismatch')
 const row=data.machine[1]
 const aliases=[]
 for(const alias of new Set([norm(data.company),norm(data.company).replace(/(LIMITED|LTD)$/,'')])){
  if(alias===key)continue
  const copy=await (await store.get('owner/'+alias+'.json'))?.json()
  if(!copy||norm(copy.ticker||'')!==key||same(copy,data))continue
  const differences=[...new Set([...Object.keys(data),...Object.keys(copy)])].filter(k=>!same(data[k],copy[k]))
  aliases.push({alias,differences,period:copy.period,date:copy.date,stage:copy.weekly?.stage,action:copy.machine?.[1],sourceChanges:Object.keys(data.sources).filter(id=>!same(copy.sources?.[id],data.sources[id]))})
 }
 const result={key,aliases,current:row[0],total:machineTotal(data.machine),verified:false}
 if(!row[1].startsWith('Market:'))return result
 validateAction(row[0],row[1],data.weekly.stage)
 const history=await store.list({prefix:'review-history/owner/'+key+'/'})
 if(history.truncated)return result
 const last=history.objects.sort((a,b)=>b.uploaded-a.uploaded)[0]
 if(!last)return result
 const old=await (await store.get(last.key)).json()
 if(!old.machine)return result
 result.previous=old.machine[1][0]
 result.oldTotal=machineTotal(old.machine)
 result.archived=last.uploaded
 old.machine[1]=row
 result.verified=same(old,data)
 for(const entry of aliases){
  const snapshot=await store.get('review-history/owner/'+entry.alias+'/'+last.key.split('/').pop())
  const previous=await snapshot?.json()
  if(previous?.machine)previous.machine[1]=row
  const copy=await (await store.get('owner/'+entry.alias+'.json')).json()
  entry.verified=same(previous,copy)
  result.verified=result.verified&&entry.verified
 }
 return result
}
