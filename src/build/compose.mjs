import fs from 'node:fs'
import path from 'node:path'
import {clientBeforeShared,client,serverEarly,server} from './manifest.mjs'
import {november} from '../domain/technical/monthly.mjs'

import {root,read,join,logicCode,sharedCode} from './fragments.mjs'

const quality=read('research/QUALITY-V2.md')
const schema=new Function(logicCode+'\n'+sharedCode+';return {sectors,pilotNames,pilotCylinder,plugs:machineMap.map(([id,name],i)=>[id,name,actionDefinitions[id]||plugMeaning[i]]),businessRubric,vTemplate}')()
const guide=read('research/SKILL.md')+'\n'+read('research/research.md')+'\n'+read('research/buckets.md')+'\n'+quality+'\n'+JSON.stringify(schema)
const scan=Object.fromEntries(Object.entries(JSON.parse(read('research/nov26.json'))).map(([symbol,closes])=>[symbol,november(closes)]))
const clientCode=logicCode+';\n'+join(clientBeforeShared)+'\n'+sharedCode+'\n'+join(client.slice(0,4))+'\nconst novSignals='+JSON.stringify(scan)+';\nconst monthlySignals={\'nov2026\':novSignals};\n'+join(client.slice(4))
const page=read('src/ui/index.html').replace('</style>',read('src/ui/styles/dashboard.css')+'</style>').replace('<!--scripts-->',()=>'<script>'+clientCode+'</script>')
const quarterRules=quality+'\n'+read('quarterly.md')
const dashboard=process.env.TTI_DASHBOARD_URL||'https://think-tank-india.airydecor256.chatgpt.site'
const worker=logicCode+';\n'+sharedCode+'\nconst dashboard='+JSON.stringify(dashboard)+',page='+JSON.stringify(page)+',guide='+JSON.stringify(guide)+';\nconst quarterRules='+JSON.stringify(quarterRules)+';\n'+join(serverEarly)+'\nconst nseHistory='+JSON.stringify(read('src/ui/pages/NSE_Financial_Dashboard.html'))+';\n'+join(server)
const output=path.join(root,'worker/index.js')
fs.mkdirSync(path.dirname(output),{recursive:true})
fs.writeFileSync(output,worker)
