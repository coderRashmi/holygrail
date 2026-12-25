// stage2-exceptions-report.mjs — Stage 2 exceptions and full 53-company reconciliation
// PM requirement: comment 8003417191 + 8003438520 — for DEV: REVIEW_READY
import { classifyFromRecord } from '../src/domain/intelligence/company-classifier.mjs'
import { readFileSync } from 'node:fs'

const dataPath = process.argv[2] || 'C:/Users/vaibh/AppData/Local/Temp/d1-company-data.json'
const selPath  = process.argv[3] || 'C:/Users/vaibh/AppData/Local/Temp/d1-selection.json'

const SECTORS = ['Consumption','Industrials','Healthcare & Chemicals','Technology','Financials']
const norm = s => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '')
const fmt1 = n => (n == null || !Number.isFinite(n)) ? '—' : n.toFixed(1)
const fmt2 = n => (n == null || !Number.isFinite(n)) ? '—' : n.toFixed(2)

function parseD1File(path) {
  const buf = readFileSync(path)
  const text = (buf[0] === 0xFF && buf[1] === 0xFE) ? buf.toString('utf16le') : buf.toString('utf8')
  const lines = text.split('\n')
  let start = -1
  for (let i = 0; i < lines.length; i++) { if (lines[i].trim() === '[') { start = i; break } }
  if (start === -1) throw new Error('No JSON array in ' + path)
  return JSON.parse(lines.slice(start).join('\n'))
}

const selParsed = parseD1File(selPath)
const selBody = JSON.parse(selParsed[0].results[0].body)
const universe = new Set(selBody.universe)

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

// Classify all 53 companies
const all = []
for (const [ticker, v] of recordMap) {
  const stage = v.weekly?.stage || null
  const result = classifyFromRecord(v, { stage })
  const snap = result.snapshot || {}
  const company = v.research?.name || v.company || ticker
  const sector = SECTORS[v.sector] || v.sector || '—'
  const date = v.date || '—'
  all.push({
    ticker,
    company,
    sector,
    machine: snap.machine,
    cylinders: snap.cylinders,
    stage,
    date,
    weightedLive: snap.weightedLiveScore,
    weightedWatch: snap.weightedWatchScore,
    weightedAdverse: snap.weightedAdverseScore,
    ips: result.ips,
    bucket: result.bucket,
    eligible: result.winnerPortfolioEligible,
    reason: result.reason,
    completeness: snap.completenessStatus,
  })
}

// Summary counts
const growthAll = all.filter(r => r.bucket === 'Growth')
const eligible = all.filter(r => r.eligible)
const turnaround = all.filter(r => r.bucket === 'TurnaroundCandidate')
const excluded = all.filter(r => r.bucket === 'Excluded')

console.log('\n=== Full 53-Company Reconciliation (Task 003 — single portfolio spec) ===\n')
console.log(`Total in universe:         ${all.length}`)
console.log(`Growth fundamental:        ${growthAll.length}  (MACHINE≥6 AND Cyl≥6, valid 21-plug, finite IPS)`)
console.log(`  of which Stage 2 eligible: ${eligible.length}`)
console.log(`  non-S2 Growth:           ${growthAll.length - eligible.length}`)
console.log(`TurnaroundCandidate:       ${turnaround.length}  (MACHINE<6 OR Cyl<6)`)
console.log(`Excluded:                  ${excluded.length}  (missing/invalid scores or incomplete spark data)`)
console.log()

// Winner Portfolio — IPR ranked
const winnerRows = [...eligible].sort((a, b) => {
  if (a.ips !== null && b.ips !== null) return b.ips - a.ips || a.ticker.localeCompare(b.ticker)
  if (a.ips !== null) return -1
  if (b.ips !== null) return 1
  return a.ticker.localeCompare(b.ticker)
}).map((r, i) => ({ ...r, ipr: i + 1 }))

console.log('=== Winner Portfolio (single portfolio, IPR ranked) ===\n')
console.log('IPR | Ticker     | Company (truncated)         | MACHINE | Cyl | Stage | IPS')
console.log('----+------------+-----------------------------+---------+-----+-------+-------')
for (const r of winnerRows) {
  const company = (r.company || '').substring(0, 28).padEnd(28)
  const ticker = r.ticker.padEnd(10)
  const ipr = String(r.ipr).padStart(3)
  console.log(`${ipr} | ${ticker} | ${company} | ${fmt1(r.machine).padStart(7)} | ${fmt1(r.cylinders).padStart(3)} | ${(r.stage||'—').padEnd(5) } | ${fmt2(r.ips)}`)
}

console.log()

// Non-S2 Growth companies (potential eligibility note)
const nonS2Growth = growthAll.filter(r => !r.eligible)
if (nonS2Growth.length) {
  console.log('=== Growth-fundamental companies NOT in Winner Portfolio (non-Stage 2) ===\n')
  for (const r of nonS2Growth.sort((a, b) => a.ticker.localeCompare(b.ticker))) {
    console.log(`  ${r.ticker} — ${r.company} — Stage: ${r.stage || '—'} — MACHINE: ${fmt1(r.machine)} — Cyl: ${fmt1(r.cylinders)} — IPS: ${fmt2(r.ips)}`)
  }
  console.log()
}

// === Stage 2 Exceptions Report (comment 8003438520) ===
// All confirmed Stage 2 companies with MACHINE<6 OR Cyl<6
const stage2All = all.filter(r => r.stage === 'S2')
const stage2Exceptions = stage2All.filter(r => !r.eligible && (
  r.bucket === 'TurnaroundCandidate' || r.bucket === 'Excluded'
))

// Three groups per comment 8003438520:
// A: MACHINE only <6 (Cyl ≥ 6)
// B: Four Cylinders only <6 (MACHINE ≥ 6)
// C: Both <6
const machineFinite = r => Number.isFinite(r.machine)
const cylFinite = r => Number.isFinite(r.cylinders)

const groupA = stage2Exceptions.filter(r => machineFinite(r) && cylFinite(r) && r.machine < 6 && r.cylinders >= 6)
const groupB = stage2Exceptions.filter(r => machineFinite(r) && cylFinite(r) && r.machine >= 6 && r.cylinders < 6)
const groupC = stage2Exceptions.filter(r => machineFinite(r) && cylFinite(r) && r.machine < 6 && r.cylinders < 6)
const groupMissing = stage2Exceptions.filter(r => !machineFinite(r) || !cylFinite(r))

const ipsSort = (a, b) => {
  if (a.ips !== null && b.ips !== null) return b.ips - a.ips || a.ticker.localeCompare(b.ticker)
  if (a.ips !== null) return -1
  if (b.ips !== null) return 1
  return a.ticker.localeCompare(b.ticker)
}

console.log('=== Stage 2 Exceptions Report (PO Review — comment 8003438520) ===\n')
console.log(`All confirmed Stage 2 companies: ${stage2All.length}`)
console.log(`Stage 2 in Winner Portfolio (eligible): ${stage2All.filter(r => r.eligible).length}`)
console.log(`Stage 2 below threshold (exceptions): ${stage2Exceptions.length}`)
console.log()

function printGroup(label, rows) {
  console.log(`--- Group ${label} (${rows.length} ${rows.length === 0 ? '— EMPTY' : 'companies'}) ---\n`)
  if (!rows.length) { console.log('  (none)\n'); return }
  for (const r of [...rows].sort(ipsSort)) {
    console.log(`  Ticker:    ${r.ticker}`)
    console.log(`  Company:   ${r.company}`)
    console.log(`  Sector:    ${r.sector}`)
    console.log(`  MACHINE:   ${fmt1(r.machine)}  |  Four Cylinders: ${fmt1(r.cylinders)}`)
    console.log(`  Stage:     ${r.stage}  |  Date: ${r.date}`)
    console.log(`  Weighted:  Live ${fmt2(r.weightedLive)}  Watch ${fmt2(r.weightedWatch)}  Adverse ${fmt2(r.weightedAdverse)}`)
    console.log(`  IPS:       ${fmt2(r.ips)}`)
    console.log(`  Exclusion: ${r.reason}  (completeness: ${r.completeness || '—'})`)
    console.log()
  }
}

printGroup('A — MACHINE only below 6 (Four Cylinders ≥ 6)', groupA)
printGroup('B — Four Cylinders only below 6 (MACHINE ≥ 6)', groupB)
printGroup('C — Both MACHINE and Four Cylinders below 6', groupC)

if (groupMissing.length) {
  console.log(`--- Stage 2 companies with missing/unverified scores (separately flagged, not counted above) ---\n`)
  for (const r of groupMissing) {
    console.log(`  ${r.ticker} — ${r.company} — MACHINE: ${fmt1(r.machine)} — Cyl: ${fmt1(r.cylinders)} — Reason: ${r.reason}`)
  }
  console.log()
}

console.log(`Summary: Group A=${groupA.length} | Group B=${groupB.length} | Group C=${groupC.length} | Missing scores=${groupMissing.length}`)
console.log(`Total Stage 2 exceptions (below threshold, confirmed Stage 2): ${stage2Exceptions.length}`)
