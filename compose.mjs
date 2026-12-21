import fs from 'node:fs'
const read=p=>fs.readFileSync(p,'utf8'),logic=read('ui/signals.js')+';\n'+read('ui/base.js')+'\n'+read('evidence.js')+'\n'+read('sector.js')
const shared=read('ui/context.js')+'\n'+read('ui/pilot.js')+'\n'+read('ui/business.js')+'\n'+read('v1.js')+'\n'+read('momentum.js')
const schema=new Function(logic+'\n'+shared+';return {sectors,pilotNames,pilotCylinder,plugs:machineMap.map(([id,name],i)=>[id,name,actionDefinitions[id]||plugMeaning[i]]),businessRubric,vTemplate}')()
const guide=read('research/SKILL.md')+'\n'+read('research/research.md')+'\n'+read('research/buckets.md')+'\n'+JSON.stringify(schema)
const simple='Use a complete TTI-V1 assessment.'
import {november} from './monthly.mjs'
const scan=Object.fromEntries(Object.entries(JSON.parse(read('research/nov26.json'))).map(([symbol,closes])=>[symbol,november(closes)]))
const page=read('ui/index.html').replace('</style>',read('ui/pilot.css')+'</style>').replace('<!--scripts-->',()=>'<script>'+logic+'\n'+read('ui/tests.js')+'\n'+shared+'\n'+read('ui/momentum.js')+'\n'+read('ui/app.js')+'\n'+read('ui/winner.js')+'\n'+'const novSignals='+JSON.stringify(scan)+';\n'+read('ui/dhan.js')+'\n'+read('ui/rank.js')+'</script>')
fs.writeFileSync('worker/index.js',logic+'\n'+shared+'\nconst dashboard="https://think-tank-india.airydecor256.chatgpt.site",page='+JSON.stringify(page)+',guide='+JSON.stringify(guide)+';\n'+'const quarterRules='+JSON.stringify(read('quarterly.md')+'\n'+simple)+';\n'+read('quarter.js')+'\nconst nseHistory='+JSON.stringify(read('ui/NSE_Financial_Dashboard.html'))+';\n'+read('history.js')+'\n'+read('server.js'))
