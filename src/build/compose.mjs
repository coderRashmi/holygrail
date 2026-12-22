import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import {logic,shared,clientBeforeShared,client,serverEarly,server,inlineModules} from './manifest.mjs'
import {november} from '../domain/technical/monthly.mjs'

const root=fileURLToPath(new URL('../../',import.meta.url))
const read=p=>fs.readFileSync(path.join(root,p),'utf8')
const fragment=p=>{
 const source=read(p)
 if(!inlineModules.has(p))return source
 // The approved pure ESM sources use static imports from rule-catalog.
 const adapted=source.replace(/^import .* from ['"]\.\/rule-catalog\.mjs['"]\s*$/gm,'').replace(/^export (?=const |function )/gm,'')
 if(/^(?:import|export)\s/m.test(adapted))throw Error('Unsupported bundle syntax in '+p)
 return adapted
}
const join=paths=>paths.map(fragment).join('\n')
const logicCode=join(logic),sharedCode=join(shared)
const schema=new Function(logicCode+'\n'+sharedCode+';return {sectors,pilotNames,pilotCylinder,plugs:machineMap.map(([id,name],i)=>[id,name,actionDefinitions[id]||plugMeaning[i]]),businessRubric,vTemplate}')()
const guide=read('research/SKILL.md')+'\n'+read('research/research.md')+'\n'+read('research/buckets.md')+'\n'+JSON.stringify(schema)
const scan=Object.fromEntries(Object.entries(JSON.parse(read('research/nov26.json'))).map(([symbol,closes])=>[symbol,november(closes)]))
const clientCode=logicCode+';\n'+join(clientBeforeShared)+'\n'+sharedCode+'\n'+join(client.slice(0,4))+'\nconst novSignals='+JSON.stringify(scan)+';\n'+join(client.slice(4))
const page=read('src/ui/index.html').replace('</style>',read('src/ui/styles/dashboard.css')+'</style>').replace('<!--scripts-->',()=>'<script>'+clientCode+'</script>')
const quarterRules=read('quarterly.md')+'\nUse a complete TTI-V1 assessment.'
const dashboard=process.env.TTI_DASHBOARD_URL||'https://think-tank-india.airydecor256.chatgpt.site'
const worker=logicCode+';\n'+sharedCode+'\nconst dashboard='+JSON.stringify(dashboard)+',page='+JSON.stringify(page)+',guide='+JSON.stringify(guide)+';\nconst quarterRules='+JSON.stringify(quarterRules)+';\n'+join(serverEarly)+'\nconst nseHistory='+JSON.stringify(read('src/ui/pages/NSE_Financial_Dashboard.html'))+';\n'+join(server)
const output=path.join(root,'worker/index.js')
fs.mkdirSync(path.dirname(output),{recursive:true})
fs.writeFileSync(output,worker)
