import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const cwd=fileURLToPath(new URL('../',import.meta.url))
for(const args of [
 ['compose.mjs'],['--test','scripts/pulse-trial.test.mjs'],['scripts/value.test.mjs'],['scripts/ipr2.test.mjs'],['scripts/fire.test.mjs'],['scripts/fire-gears.test.mjs'],['scripts/financial-strength.test.mjs'],['--check','worker/index.js'],['--test','scripts/scoring.test.mjs','scripts/moat.test.mjs','scripts/winner-v2.test.mjs','scripts/research-quality.test.mjs'],
 ['--test','scripts/d1-storage.test.mjs'],['scripts/machine-update.test.mjs'],['scripts/context-check.mjs'],['scripts/check.mjs'],['scripts/spark-test.mjs'],
 ['scripts/winner-test.mjs'],['scripts/dhan-test.mjs'],['scripts/intelligence.test.mjs'],['scripts/gis.test.mjs'],['scripts/ips.test.mjs'],['scripts/intelligence-integration.test.mjs']
]){
 console.log('\n> node '+args.join(' '))
 const result=spawnSync(process.execPath,args,{cwd,stdio:'inherit'})
 if(result.error)throw result.error
 if(result.status!==0)process.exit(result.status??1)
}

