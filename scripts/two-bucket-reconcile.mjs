// Temporary reconciliation script — two-bucket classification on D1 staging data
import { classifyFromRecord } from '../src/domain/intelligence/company-classifier.mjs'
import { readFileSync } from 'node:fs'

const dataPath = process.argv[2] || 'C:/Users/vaibh/AppData/Local/Temp/d1-company-data.json'
const selPath = process.argv[3] || 'C:/Users/vaibh/AppData/Local/Temp/d1-selection.json'
const norm = s => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '')

function parseD1File(path) {
  const buf = readFileSync(path)
  const text = (buf[0] === 0xFF && buf[1] === 0xFE) ? buf.toString('utf16le') : buf.toString('utf8')
  const lines = text.split('\n')
  let start = -1
  for (let i = 0; i < lines.length; i++) { if (lines[i].trim() === '[') { start = i; break } }
  if (start === -1) throw new Error('No JSON array in ' + path)
  return JSON.parse(lines.slice(start).join('\n'))
}

// Get the 53-company universe from the selection file
const selParsed = parseD1File(selPath)
const selBody = JSON.parse(selParsed[0].results[0].body)
const universe = new Set(selBody.universe)

// Build a de-duplicated record map (first occurrence per canonical ticker)
const dataParsed = parseD1File(dataPath)
const allRows = dataParsed[0].results
const recordMap = new Map()
for (const row of allRows) {
  let v; try { v = JSON.parse(row.body) } catch { continue }
  const keyTicker = norm(row.key.replace('owner/', '').replace('.json', ''))
  const bodyTicker = norm(v.ticker || v.research?.ticker || v.company || '')
  const canonical = universe.has(keyTicker) ? keyTicker : universe.has(bodyTicker) ? bodyTicker : keyTicker
  if (universe.has(canonical) && !recordMap.has(canonical)) recordMap.set(canonical, v)
}

const counts = { Growth: 0, TurnaroundCandidate: 0, Excluded: 0, eligible: 0 }
const growthFundamental = []
const eligibleTickers = []

for (const [ticker, v] of recordMap) {
  const stage = v.weekly?.stage || null
  const result = classifyFromRecord(v, { stage })
  counts[result.bucket]++
  if (result.bucket === 'Growth') growthFundamental.push(ticker + (result.winnerPortfolioEligible ? '*' : ''))
  if (result.winnerPortfolioEligible) { counts.eligible++; eligibleTickers.push(ticker) }
}

const total = counts.Growth + counts.TurnaroundCandidate + counts.Excluded
console.log('\nTwo-bucket reconciliation (D1 staging, two-bucket classifier):')
console.log('  Growth (MACHINE\u22656 AND Cyl\u22656):', counts.Growth, '  of which Stage 2 eligible:', counts.eligible)
console.log('  TurnaroundCandidate (either score <6):', counts.TurnaroundCandidate)
console.log('  Excluded (missing scores):', counts.Excluded)
console.log('  Total (must = 53):', total)
console.log('\nGrowth fundamental (* = Stage 2):', growthFundamental.sort().join(', '))
console.log('\nGrowth Portfolio (Stage 2):', eligibleTickers.sort().join(', '))
