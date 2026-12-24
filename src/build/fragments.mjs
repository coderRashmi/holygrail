import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import {logic,shared,inlineModules} from './manifest.mjs'
const root=fileURLToPath(new URL('../../',import.meta.url))
const read=p=>fs.readFileSync(path.join(root,p),'utf8')
const fragment=p=>{
 const source=read(p)
 if(!inlineModules.has(p))return source
 // The approved pure ESM sources use static imports from rule-catalog.
 const adapted=source.replace(/^import .* from ['"]\.\/rule-catalog\.mjs['"]\s*$/gm,'').replace(/^import\s*\{[^{}]*\}\s*from\s*['"][^'"]*(?:spark-weights|gis-rules|intelligence-engine|gis-engine|ips-engine|spark-adapter|company-classifier|scoring|rule-catalog)\.mjs['"]\s*;?\s*$/gm,'').replace(/^export (?=const |function )/gm,'')
 if(/^(?:import|export)\s/m.test(adapted))throw Error('Unsupported bundle syntax in '+p)
 return adapted
}
const join=paths=>paths.map(fragment).join('\n')
const logicCode=join(logic),sharedCode=join(shared)
export {root,read,join,logicCode,sharedCode}
