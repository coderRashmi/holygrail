// GIS Classification Report — 53-company universe (read-only audit script)
// Reads cached D1 staging data from the Task 3.0 audit. No writes or reassessment.
// Requires: C:/Users/vaibh/AppData/Local/Temp/d1-company-data.json
//           C:/Users/vaibh/AppData/Local/Temp/d1-selection.json
// (produced by the Task 3.0 D1 audit; paths are environment-specific)
import fs from 'node:fs'
import { intelligenceSnapshot } from '../src/domain/intelligence/intelligence-engine.mjs'
import { classifyCompany } from '../src/domain/intelligence/gis-engine.mjs'
import { machineTotal, cylinderScore } from '../src/domain/assessment/scoring.mjs'
import { pilotWeights } from '../src/domain/assessment/rule-catalog.mjs'

const PLUGS = ['M1','M2','M3','A1','A2','A3','C1','C2','C3','H1','H2','H3','I1','I2','I3','N1','N2','N3','E1','E2','E3']
const VALID = new Set(['Live','Adverse','Watch','Neutral'])
const verdict = s => ['Both','Upcoming','Emerging'].includes(s) ? 'Watch' : ['Inactive','Expired','Unverified'].includes(s) ? 'Neutral' : s
const norm = s => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '')

function parseD1File(path) {
  const raw = fs.readFileSync(path)
  const text = raw[0] === 0xFF && raw[1] === 0xFE ? raw.toString('utf16le') : raw.toString('utf8')
  const lines = text.split('\n')
  let start = -1
  for (let i = 0; i < lines.length; i++) { if (lines[i].trim() === '[') { start = i; break } }
  if (start === -1) throw new Error('No JSON array in ' + path)
  return JSON.parse(lines.slice(start).join('\n'))
}

const selParsed = parseD1File('C:/Users/vaibh/AppData/Local/Temp/d1-selection.json')
const selBody = JSON.parse(selParsed[0].results[0].body)
const universe = new Set(selBody.universe)

const dataParsed = parseD1File('C:/Users/vaibh/AppData/Local/Temp/d1-company-data.json')
const allRows = dataParsed[0].results

const recordMap = new Map()
for (const row of allRows) {
  let v; try { v = JSON.parse(row.body) } catch { continue }
  const keyTicker = norm(row.key.replace('owner/', '').replace('.json', ''))
  const bodyTicker = norm(v.ticker || v.research?.ticker || v.company || '')
  const canonical = universe.has(keyTicker) ? keyTicker : universe.has(bodyTicker) ? bodyTicker : keyTicker
  if (universe.has(canonical) && !recordMap.has(canonical)) recordMap.set(canonical, v)
}

function sparkRows(v) {
  const bp = v.format === 'TTI-V1' ? v.plugs : v.plugs || {}
  const sp = v.sparkSupplement?.plugs || {}
  const ap = v.actionReview?.plugs || {}
  const src = { ...ap, ...bp, ...sp }
  return PLUGS.map(code => {
    const item = src[code]
    if (!item) return { code, status: '' }
    const status = verdict(item[0])
    return { code, status: VALID.has(status) ? status : '' }
  })
}

function computeMachine(v) {
  if (!Array.isArray(v.machine) || v.machine.length !== 7) return NaN
  return machineTotal(v.machine, pilotWeights)
}

function computeCylinders(v) {
  if (!Array.isArray(v.cylinders) || v.cylinders.length < 1) return NaN
  return cylinderScore(v.cylinders)
}

console.log('\nTask 3.2 — GIS Classification Report (D1 Staging — read-only)')
console.log('53-company universe · ' + new Date().toISOString().slice(0, 10))
console.log('Pipeline: intelligenceSnapshot() → classifyCompany()\n')

const COL = { ticker: 14, machine: 8, cyl: 5, lc: 5, liveS: 8, watchS: 8, advS: 7, gis: 28, cls: 14, stage: 6, wp: 5 }

const hdr = [
  'Company'.padEnd(COL.ticker),
  'MACHINE'.padStart(COL.machine),
  'Cyl'.padStart(COL.cyl),
  'LC'.padStart(COL.lc),
  'LiveSc'.padStart(COL.liveS),
  'WatchSc'.padStart(COL.watchS),
  'AdvSc'.padStart(COL.advS),
  'GIS Signal'.padEnd(COL.gis),
  'Classification'.padEnd(COL.cls),
  'Stage'.padStart(COL.stage),
  'WP'.padStart(COL.wp),
  'Reason',
].join(' | ')

console.log('='.repeat(hdr.length))
console.log(hdr)
console.log('-'.repeat(hdr.length))

const sortedUniverse = [...universe].sort()
const rows = []

for (const ticker of sortedUniverse) {
  const v = recordMap.get(ticker)
  if (!v) {
    console.log(ticker.slice(0, COL.ticker).padEnd(COL.ticker) + ' | NO D1 RECORD')
    continue
  }

  const machine = computeMachine(v)
  const cylinders = computeCylinders(v)
  const stage = v.weekly?.stage || null

  // Canonical pipeline: intelligenceSnapshot() produces the shared snapshot
  // that both Task 3.1 and Task 3.2 engines consume.
  const snapshot = intelligenceSnapshot(
    { ticker, machine, cylinders },
    sparkRows(v),
  )

  const result = classifyCompany(snapshot, { stage })
  rows.push({ ticker, machine, cylinders, stage, ...snapshot, ...result })

  console.log([
    ticker.slice(0, COL.ticker).padEnd(COL.ticker),
    (Number.isFinite(machine) ? machine.toFixed(2) : 'N/A').padStart(COL.machine),
    (Number.isFinite(cylinders) ? cylinders.toFixed(2) : 'N/A').padStart(COL.cyl),
    String(snapshot.liveCount).padStart(COL.lc),
    snapshot.weightedLiveScore.toFixed(1).padStart(COL.liveS),
    snapshot.weightedWatchScore.toFixed(1).padStart(COL.watchS),
    snapshot.weightedAdverseScore.toFixed(1).padStart(COL.advS),
    result.signal.padEnd(COL.gis),
    result.classification.padEnd(COL.cls),
    (stage || 'N/A').padStart(COL.stage),
    (result.winnerPortfolioEligible ? 'YES' : 'no').padStart(COL.wp),
    result.reason,
  ].join(' | '))
}

console.log('='.repeat(hdr.length))

// ─── Summary ─────────────────────────────────────────────────────────────────
const byClass = {}
for (const { classification } of rows) byClass[classification] = (byClass[classification] || 0) + 1
const wpEligible = rows.filter(r => r.winnerPortfolioEligible).length

console.log('\nClassification summary:')
for (const [cls, count] of Object.entries(byClass).sort()) {
  console.log(`  ${cls.padEnd(16)} ${count}`)
}
console.log(`  ${'Winner Portfolio'.padEnd(16)} ${wpEligible}  (Stage 2 confirmed)`)

const stages = {}
for (const { stage } of rows) stages[stage || 'null'] = (stages[stage || 'null'] || 0) + 1
console.log('\nStage distribution: ' + Object.entries(stages).map(([k, v]) => `${k}=${v}`).join(', '))

const invalid = rows.filter(r => r.completenessStatus !== 'Valid')
if (invalid.length) console.log('\nNote: ' + invalid.length + ' non-Valid: ' + invalid.map(r => r.ticker).join(', '))

console.log('\nSnapshot contract used: weightedLiveScore / weightedWatchScore / weightedAdverseScore')
