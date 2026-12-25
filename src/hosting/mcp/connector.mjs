// A separate, explicitly scoped service credential. Never accept it on browser routes.
import {privateResponse} from '../auth/github.mjs'
import {createD1ObjectStore} from '../../server/storage/d1-object-store.mjs'

export const CONNECTOR_PATH='/connector/mcp'
const versions=['2025-03-26','2025-06-18','2025-11-25','2026-07-28']
const maxBytes=32*1024, encoder=new TextEncoder()
const isObject=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const ticker=v=>typeof v==='string'&&/^[A-Z0-9]{1,30}$/.test(v)
const token=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(v)
const serviceTools=new Set(['sector_rankings','get_machine_dimension','update_machine_dimension'])
const customTools=[
 {name:'read_research_universe',description:'Read the frozen FreedomBits staging universe, Super 20, ranked and Winners selections. Read only.',annotations:{readOnlyHint:true,openWorldHint:false},inputSchema:{type:'object',properties:{},additionalProperties:false}},
 {name:'get_company_assessment',description:'Read the saved full company assessment by canonical ticker in FreedomBits staging. Read only.',annotations:{readOnlyHint:true,openWorldHint:false},inputSchema:{type:'object',properties:{company:{type:'string',pattern:'^[A-Z0-9]{1,30}$'}},required:['company'],additionalProperties:false}}
]
const error=(id,code,message,status=200)=>json({jsonrpc:'2.0',id:id??null,error:{code,message}},status)
const reply=(id,result)=>json({jsonrpc:'2.0',id,result})
const json=(value,status=200)=>privateResponse(JSON.stringify(value),status,{'Content-Type':'application/json; charset=utf-8'})
const toolError=message=>({isError:true,content:[{type:'text',text:message}]})
async function authorized(request,secret){
 const presented=request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/i)?.[1]
 if(!token(presented))return false
 // Web Crypto HMAC verification compares the supplied credential without a
 // variable-time plaintext comparison. The random key has 256 bits of entropy.
 const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])
 const candidate=await crypto.subtle.importKey('raw',encoder.encode(presented),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const challenge=encoder.encode('FreedomBits connector v1')
 return crypto.subtle.verify('HMAC',key,await crypto.subtle.sign('HMAC',candidate,challenge),challenge)
}
async function readJson(request){
 const len=Number(request.headers.get('content-length')||0)
 if(len>maxBytes)throw Error('limit')
 const reader=request.body?.getReader()
 if(!reader)throw Error('body')
 const parts=[];let size=0
 try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBytes){await reader.cancel();throw Error('limit')}parts.push(value)}}finally{reader.releaseLock()}
 const all=new Uint8Array(size);let offset=0
 for(const part of parts){all.set(part,offset);offset+=part.byteLength}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(all))
}
async function internal(application,store,origin,method,params={}){
 // Only the explicitly mapped, validated calls below reach the existing dispatcher.
 // No client identity, bearer, cookies, or arbitrary path is forwarded.
 const req=new Request(origin+'/mcp',{method:'POST',headers:{'Content-Type':'application/json','oai-authenticated-user-id':'owner'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})
 const res=await application.fetch(req,{BUCKET:store})
 if(!res.ok)throw Error('Internal service unavailable')
 const body=await res.json()
 if(!body.result)throw Error('Internal service unavailable')
 return body.result
}
async function selection(store){
 const obj=await store.get('research-selection/owner/Q2FY27.json')
 const saved=obj?await obj.json():null
 if(!Array.isArray(saved?.universe)||saved.universe.length!==53||new Set(saved.universe).size!==53||!saved.universe.every(ticker))throw Error('Locked 53-company universe is unavailable')
 return saved
}
async function callTool(application,store,env,params){
 if(!isObject(params)||typeof params.name!=='string')return toolError('Invalid tool request')
 const args=params.arguments??{}
 if(!isObject(args))return toolError('Arguments must be an object')
 const name=params.name
 if(name==='read_research_universe'){
  if(Object.keys(args).length)return toolError('No arguments expected')
  return {content:[{type:'text',text:JSON.stringify(await selection(store))}]}
 }
 if(name==='get_company_assessment'){
  if(!ticker(args.company)||Object.keys(args).length!==1)return toolError('Provide a canonical ticker')
  return internal(application,store,env.STAGING_ORIGIN,'tools/call',{name:'assessment_guide',arguments:{company:'Quarterly: '+args.company}})
 }
 if(!serviceTools.has(name))return toolError('Tool not available on this connector')
 if(name!=='sector_rankings'&&!ticker(args.company))return toolError('Provide a canonical ticker')
 if(name==='update_machine_dimension'){
  if(env.MCP_MACHINE_WRITES!=='enabled')return toolError('MACHINE writes are disabled pending owner verification')
  const lock=await selection(store)
  if(!lock.universe.includes(args.company))return toolError('Company is not in the locked research universe')
 }
 return internal(application,store,env.STAGING_ORIGIN,'tools/call',{name,arguments:args})
}
export async function connectorMcp(request,env,application){
 const url=new URL(request.url),origin=request.headers.get('Origin')
 if(url.origin!==env?.STAGING_ORIGIN||origin!==null&&origin!==url.origin)return privateResponse('Forbidden host or origin.',403)
 if(url.search)return privateResponse('Query parameters are not supported.',400)
 if(!env.DB||!token(env.MCP_API_KEY)||env.MCP_API_KEY===env.SESSION_SECRET)return privateResponse('Private connector is not configured.',503)
 try{if(!await authorized(request,env.MCP_API_KEY))return privateResponse('Authentication required.',401,{'WWW-Authenticate':'Bearer realm="FreedomBits"'})}catch{return privateResponse('Authentication unavailable.',503)}
 if(request.method!=='POST')return privateResponse(null,405,{Allow:'POST'})
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||''))return privateResponse('Expected JSON.',415)
 const protocol=request.headers.get('MCP-Protocol-Version')
 if(protocol&&!versions.includes(protocol))return error(null,-32600,'Unsupported protocol version',400)
 let msg
 try{msg=await readJson(request)}catch(e){return error(null,-32700,e.message==='limit'?'Request too large':'Invalid JSON',e.message==='limit'?413:400)}
 if(!isObject(msg)||msg.jsonrpc!=='2.0'||typeof msg.method!=='string'||(msg.id!==undefined&&typeof msg.id!=='string'&&!(typeof msg.id==='number'&&Number.isFinite(msg.id))))return error(null,-32600,'Invalid request',400)
 const {id,method,params={}}=msg
 if(id===undefined)return method.startsWith('notifications/')?privateResponse(null,202):error(null,-32600,'Request ID required',400)
 try{
  if(method==='initialize')return reply(id,{protocolVersion:versions.includes(params?.protocolVersion)?params.protocolVersion:'2025-11-25',capabilities:{tools:{}},serverInfo:{name:'freedombits-staging',version:'1.0.0'},instructions:'Private FreedomBits staging data. Read first; update only explicitly authorized MACHINE dimensions. Never change selections or use full report replacement.'})
  if(method==='ping')return reply(id,{})
  if(method==='server/discover')return reply(id,{supportedVersions:versions,capabilities:{tools:{}}})
  const store=createD1ObjectStore(env.DB)
  if(method==='tools/list'){
   const result=await internal(application,store,env.STAGING_ORIGIN,'tools/list')
   const tools=result.tools.filter(t=>serviceTools.has(t.name)).map(t=>({...t,annotations:{...t.annotations,readOnlyHint:t.name!=='update_machine_dimension',destructiveHint:t.name==='update_machine_dimension',idempotentHint:false,openWorldHint:false}}))
   return reply(id,{tools:[...customTools,...tools]})
  }
  if(method==='tools/call')return reply(id,await callTool(application,store,env,params))
  return error(id,-32601,'Unknown method')
 }catch{return reply(id,toolError('FreedomBits staging data operation failed. No retry of a write without rereading the dimension.'))}
}
