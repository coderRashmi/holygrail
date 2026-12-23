import {readFileSync} from 'node:fs'
import {preflight} from './research-quality.mjs'
const [file,flag,scope,...extra]=process.argv.slice(2)
try{
 if(!file||extra.length||(flag!==undefined&&(flag!=='--only'||!scope)))throw Error('Usage: npm run research:check -- draft.json [--only machine.A]')
 const result=preflight(JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,'')),scope)
 console.log(JSON.stringify(result,null,2))
 if(result.errors.length)process.exitCode=1
 else console.log('Structural checks passed. Editorial and evidence review still required.')
}catch(e){
 console.error(e instanceof SyntaxError?'Invalid JSON draft':e.message)
 process.exitCode=2
}
