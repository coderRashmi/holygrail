// node scripts/moat-preview.mjs < private-review.json
// {"rows":[[4],[4],[3],[4],[4],[4],[4]],"review":{"existence":2,"persistence":true,"barrier":true,"resilience":false}}
import {readFileSync} from 'node:fs'
import {previewMoat} from '../src/domain/assessment/moat.mjs'
const {rows,review}=JSON.parse(readFileSync(0,'utf8'))
console.log(JSON.stringify(previewMoat(rows,review),(_,v)=>typeof v==='number'?Number(v.toFixed(3)):v))
