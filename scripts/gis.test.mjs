// GIS Engine — acceptance tests (Task 3.2)
import assert from 'node:assert/strict'
import { calcGisSignal, classifyCompany } from '../src/domain/intelligence/gis-engine.mjs'
import { GIS_SIGNAL, CLASSIFICATION, GIS_VERSION } from '../src/domain/intelligence/gis-rules.mjs'

// Base valid snapshot — Accelerator-shaped
const BASE = Object.freeze({
  completenessStatus: 'Valid',
  machine: 7,
  cylinders: 7,
  liveScore: 8,
  watchScore: 10,
  adverseScore: 0,
  liveCount: 4,
  watchCount: 2,
  adverseCount: 0,
  neutralCount: 15,
})

function snap(overrides) { return { ...BASE, ...overrides } }

let pass = 0, fail = 0

function test(name, fn) {
  try {
    fn()
    console.log(`  PASS  ${name}`)
    pass++
  } catch (e) {
    console.error(`  FAIL  ${name}: ${e.message}`)
    fail++
  }
}

console.log('\nTask 3.2 — GIS Engine acceptance tests\n')

// ─── Classification: Accelerator ─────────────────────────────────────────────

test('T01: Accelerator — MACHINE 7, Cyl 7, watch > live, liveCount 4', () => {
  const r = classifyCompany(snap(), { stage: 'S2' })
  assert.equal(r.classification, CLASSIFICATION.ACCELERATOR)
  assert.equal(r.signal, GIS_SIGNAL.POTENTIAL_GROWTH_INFLECTION)
  assert.equal(r.fundamentalEligible, true)
  assert.equal(r.winnerPortfolioEligible, true)
  assert.equal(r.reason, 'VALID_ACCELERATOR')
  assert.equal(r.ruleVersion, GIS_VERSION)
})

test('T02: Accelerator — MACHINE exactly 6, Cyl exactly 6 (threshold boundary)', () => {
  const r = classifyCompany(snap({ machine: 6, cylinders: 6 }), { stage: 'S2' })
  assert.equal(r.classification, CLASSIFICATION.ACCELERATOR)
  assert.equal(r.fundamentalEligible, true)
})

test('T03: Accelerator — Stage S2 → winnerPortfolioEligible true', () => {
  const r = classifyCompany(snap(), { stage: 'S2' })
  assert.equal(r.winnerPortfolioEligible, true)
})

test('T04: Accelerator — Stage S1 → winnerPortfolioEligible false', () => {
  const r = classifyCompany(snap(), { stage: 'S1' })
  assert.equal(r.classification, CLASSIFICATION.ACCELERATOR)
  assert.equal(r.fundamentalEligible, true)
  assert.equal(r.winnerPortfolioEligible, false)
})

test('T05: Accelerator — Stage null → winnerPortfolioEligible false', () => {
  const r = classifyCompany(snap(), { stage: null })
  assert.equal(r.classification, CLASSIFICATION.ACCELERATOR)
  assert.equal(r.winnerPortfolioEligible, false)
})

test('T06: Accelerator — Stage omitted → winnerPortfolioEligible false', () => {
  const r = classifyCompany(snap())
  assert.equal(r.classification, CLASSIFICATION.ACCELERATOR)
  assert.equal(r.winnerPortfolioEligible, false)
})

// ─── Classification: Compounder (Growth Execution) ───────────────────────────

test('T07: Compounder (GE) — MACHINE 6, Cyl 6, live > watch, liveCount 3, watchScore > 0', () => {
  const r = classifyCompany(
    snap({ liveScore: 12, watchScore: 6, liveCount: 3, watchCount: 2 }),
    { stage: 'S2' },
  )
  assert.equal(r.classification, CLASSIFICATION.COMPOUNDER)
  assert.equal(r.signal, GIS_SIGNAL.GROWTH_EXECUTION)
  assert.equal(r.fundamentalEligible, true)
  assert.equal(r.winnerPortfolioEligible, true)
  assert.equal(r.reason, 'VALID_COMPOUNDER')
})

test('T08: Compounder (GE) — MACHINE 8, Cyl 9, liveCount exactly 3', () => {
  const r = classifyCompany(
    snap({ machine: 8, cylinders: 9, liveScore: 10, watchScore: 4, liveCount: 3, watchCount: 1 }),
    { stage: 'S2' },
  )
  assert.equal(r.classification, CLASSIFICATION.COMPOUNDER)
  assert.equal(r.signal, GIS_SIGNAL.GROWTH_EXECUTION)
})

// ─── Classification: Compounder (Established Growth, zero Watch) ─────────────

test('T09: Compounder (EG) — zero watchScore, liveCount 3, MACHINE 8, Cyl 7', () => {
  const r = classifyCompany(
    snap({ machine: 8, cylinders: 7, liveScore: 10, watchScore: 0, liveCount: 4, watchCount: 0 }),
    { stage: 'S2' },
  )
  assert.equal(r.classification, CLASSIFICATION.COMPOUNDER)
  assert.equal(r.signal, GIS_SIGNAL.ESTABLISHED_GROWTH)
  assert.equal(r.fundamentalEligible, true)
  assert.equal(r.winnerPortfolioEligible, true)
})

test('T10: Compounder (EG) — zero watchScore, liveCount exactly 3', () => {
  const r = classifyCompany(
    snap({ machine: 7, cylinders: 6, liveScore: 6, watchScore: 0, liveCount: 3, watchCount: 0 }),
    { stage: 'S2' },
  )
  assert.equal(r.classification, CLASSIFICATION.COMPOUNDER)
  assert.equal(r.signal, GIS_SIGNAL.ESTABLISHED_GROWTH)
})

// ─── Classification: Turnaround ───────────────────────────────────────────────

test('T11: Turnaround — MACHINE 4, Cyl 8, PGI, Stage S2', () => {
  const r = classifyCompany(
    snap({ machine: 4, cylinders: 8 }),
    { stage: 'S2' },
  )
  assert.equal(r.classification, CLASSIFICATION.TURNAROUND)
  assert.equal(r.signal, GIS_SIGNAL.POTENTIAL_GROWTH_INFLECTION)
  assert.equal(r.fundamentalEligible, true)
  assert.equal(r.winnerPortfolioEligible, true)
  assert.equal(r.reason, 'VALID_TURNAROUND')
})

test('T12: Turnaround — MACHINE 7, Cyl 5, PGI', () => {
  const r = classifyCompany(snap({ machine: 7, cylinders: 5 }), { stage: 'S2' })
  assert.equal(r.classification, CLASSIFICATION.TURNAROUND)
  assert.equal(r.signal, GIS_SIGNAL.POTENTIAL_GROWTH_INFLECTION)
  assert.equal(r.winnerPortfolioEligible, true)
})

test('T13: Turnaround — both MACHINE 5 and Cyl 5, PGI', () => {
  const r = classifyCompany(snap({ machine: 5, cylinders: 5 }), { stage: 'S2' })
  assert.equal(r.classification, CLASSIFICATION.TURNAROUND)
})

test('T14: Turnaround — Stage S1 → winnerPortfolioEligible false', () => {
  const r = classifyCompany(snap({ machine: 4, cylinders: 8 }), { stage: 'S1' })
  assert.equal(r.classification, CLASSIFICATION.TURNAROUND)
  assert.equal(r.fundamentalEligible, true)
  assert.equal(r.winnerPortfolioEligible, false)
})

// ─── Classification: Unclassified ────────────────────────────────────────────

test('T15: Unclassified — Emerging Opportunity (watch > live, liveCount 3)', () => {
  const r = classifyCompany(
    snap({ liveScore: 6, watchScore: 8, liveCount: 3 }),
    { stage: 'S2' },
  )
  assert.equal(r.classification, CLASSIFICATION.UNCLASSIFIED)
  assert.equal(r.signal, GIS_SIGNAL.EMERGING_OPPORTUNITY)
  assert.equal(r.fundamentalEligible, false)
  assert.equal(r.winnerPortfolioEligible, false)
  assert.equal(r.reason, 'EMERGING_OPPORTUNITY')
})

test('T16: Unclassified — Insufficient Momentum (live >= watch, liveCount 2)', () => {
  const r = classifyCompany(
    snap({ liveScore: 6, watchScore: 2, liveCount: 2 }),
    { stage: 'S2' },
  )
  assert.equal(r.classification, CLASSIFICATION.UNCLASSIFIED)
  assert.equal(r.signal, GIS_SIGNAL.INSUFFICIENT_MOMENTUM)
  assert.equal(r.fundamentalEligible, false)
  assert.equal(r.winnerPortfolioEligible, false)
  assert.equal(r.reason, 'INSUFFICIENT_MOMENTUM')
})

test('T17: Unclassified — MACHINE 5, Cyl 7, Growth Execution (below threshold)', () => {
  const r = classifyCompany(
    snap({ machine: 5, cylinders: 7, liveScore: 10, watchScore: 4, liveCount: 3, watchCount: 1 }),
    { stage: 'S2' },
  )
  assert.equal(r.classification, CLASSIFICATION.UNCLASSIFIED)
  assert.equal(r.signal, GIS_SIGNAL.GROWTH_EXECUTION)
  assert.equal(r.reason, 'BELOW_ELIGIBILITY_THRESHOLD')
  assert.equal(r.winnerPortfolioEligible, false)
})

test('T18: Unclassified — EO with Stage S2 does not qualify for Winner Portfolio', () => {
  const r = classifyCompany(
    snap({ liveScore: 4, watchScore: 8, liveCount: 3 }),
    { stage: 'S2' },
  )
  assert.equal(r.classification, CLASSIFICATION.UNCLASSIFIED)
  assert.equal(r.winnerPortfolioEligible, false)
})

// ─── Live Count Boundaries ───────────────────────────────────────────────────

test('T19: liveCount 4, watch > live → PGI (not EO)', () => {
  const { signal } = calcGisSignal(snap({ liveScore: 4, watchScore: 6, liveCount: 4 }))
  assert.equal(signal, GIS_SIGNAL.POTENTIAL_GROWTH_INFLECTION)
})

test('T20: liveCount 3, watch > live → EO (not PGI)', () => {
  const { signal } = calcGisSignal(snap({ liveScore: 4, watchScore: 6, liveCount: 3 }))
  assert.equal(signal, GIS_SIGNAL.EMERGING_OPPORTUNITY)
})

test('T21: liveCount 2, watch > live → EO', () => {
  const { signal } = calcGisSignal(snap({ liveScore: 2, watchScore: 6, liveCount: 2 }))
  assert.equal(signal, GIS_SIGNAL.EMERGING_OPPORTUNITY)
})

test('T22: liveCount 3, live >= watch → GE or EG (not IM)', () => {
  const { signal } = calcGisSignal(snap({ liveScore: 8, watchScore: 4, liveCount: 3, watchCount: 1 }))
  assert.equal(signal, GIS_SIGNAL.GROWTH_EXECUTION)
})

test('T23: liveCount 2, live >= watch → IM', () => {
  const { signal } = calcGisSignal(snap({ liveScore: 6, watchScore: 2, liveCount: 2 }))
  assert.equal(signal, GIS_SIGNAL.INSUFFICIENT_MOMENTUM)
})

// ─── Equality: liveScore == watchScore ───────────────────────────────────────

test('T24: liveScore equals watchScore → not PGI → eligible for Compounder', () => {
  const r = classifyCompany(
    snap({ liveScore: 8, watchScore: 8, liveCount: 4, watchCount: 2 }),
    { stage: 'S2' },
  )
  assert.equal(r.signal, GIS_SIGNAL.GROWTH_EXECUTION)
  assert.equal(r.classification, CLASSIFICATION.COMPOUNDER)
})

// ─── Invalid / Incomplete Snapshots ─────────────────────────────────────────

test('T25: completenessStatus Incomplete → INVALID_SNAPSHOT', () => {
  const r = classifyCompany(snap({ completenessStatus: 'Incomplete' }), { stage: 'S2' })
  assert.equal(r.classification, CLASSIFICATION.UNCLASSIFIED)
  assert.equal(r.signal, GIS_SIGNAL.ASSESSMENT_PENDING)
  assert.equal(r.reason, 'INVALID_SNAPSHOT')
  assert.equal(r.winnerPortfolioEligible, false)
})

test('T26: completenessStatus Invalid → INVALID_SNAPSHOT', () => {
  const r = classifyCompany(snap({ completenessStatus: 'Invalid' }), { stage: 'S2' })
  assert.equal(r.classification, CLASSIFICATION.UNCLASSIFIED)
  assert.equal(r.reason, 'INVALID_SNAPSHOT')
})

test('T27: null snapshot → INVALID_SNAPSHOT', () => {
  const r = classifyCompany(null, { stage: 'S2' })
  assert.equal(r.classification, CLASSIFICATION.UNCLASSIFIED)
  assert.equal(r.reason, 'INVALID_SNAPSHOT')
})

// ─── Missing Fundamental Scores ──────────────────────────────────────────────

test('T28: machine null → MISSING_FUNDAMENTAL_SCORE', () => {
  const r = classifyCompany(snap({ machine: null }), { stage: 'S2' })
  assert.equal(r.classification, CLASSIFICATION.UNCLASSIFIED)
  assert.equal(r.reason, 'MISSING_FUNDAMENTAL_SCORE')
  assert.equal(r.winnerPortfolioEligible, false)
})

test('T29: cylinders NaN → MISSING_FUNDAMENTAL_SCORE', () => {
  const r = classifyCompany(snap({ cylinders: NaN }), { stage: 'S2' })
  assert.equal(r.classification, CLASSIFICATION.UNCLASSIFIED)
  assert.equal(r.reason, 'MISSING_FUNDAMENTAL_SCORE')
})

test('T30: machine undefined → MISSING_FUNDAMENTAL_SCORE', () => {
  const { machine: _m, ...noMachine } = snap()
  const r = classifyCompany(noMachine, { stage: 'S2' })
  assert.equal(r.reason, 'MISSING_FUNDAMENTAL_SCORE')
})

// ─── Mutual Exclusivity / Precedence ────────────────────────────────────────

test('T31: Accelerator and Turnaround are mutually exclusive — MACHINE >= 6 wins', () => {
  const acc = classifyCompany(snap({ machine: 6, cylinders: 6 }), { stage: 'S2' })
  const turn = classifyCompany(snap({ machine: 5, cylinders: 6 }), { stage: 'S2' })
  assert.equal(acc.classification, CLASSIFICATION.ACCELERATOR)
  assert.equal(turn.classification, CLASSIFICATION.TURNAROUND)
})

test('T32: Classification change — Accelerator input, machine changed 7→5 → Turnaround', () => {
  const before = classifyCompany(snap({ machine: 7 }), { stage: 'S2' })
  const after = classifyCompany(snap({ machine: 5 }), { stage: 'S2' })
  assert.equal(before.classification, CLASSIFICATION.ACCELERATOR)
  assert.equal(after.classification, CLASSIFICATION.TURNAROUND)
})

test('T33: Classification change — Compounder, liveCount drops 3→2 → Unclassified IM', () => {
  const before = classifyCompany(
    snap({ liveScore: 10, watchScore: 4, liveCount: 3, watchCount: 1 }),
    { stage: 'S2' },
  )
  const after = classifyCompany(
    snap({ liveScore: 6, watchScore: 2, liveCount: 2, watchCount: 1 }),
    { stage: 'S2' },
  )
  assert.equal(before.classification, CLASSIFICATION.COMPOUNDER)
  assert.equal(after.classification, CLASSIFICATION.UNCLASSIFIED)
  assert.equal(after.signal, GIS_SIGNAL.INSUFFICIENT_MOMENTUM)
})

// ─── No IPS / Pulse dependency ──────────────────────────────────────────────

test('T34: Output has no IPS or Pulse fields', () => {
  const r = classifyCompany(snap(), { stage: 'S2' })
  assert.ok(!('ips' in r), 'ips should not be present')
  assert.ok(!('pulse' in r), 'pulse should not be present')
  assert.ok(!('ipr' in r), 'ipr should not be present')
})

// ─── ruleVersion propagation ─────────────────────────────────────────────────

test('T35: ruleVersion is GIS_VERSION on all paths', () => {
  const cases = [
    classifyCompany(snap(), { stage: 'S2' }),
    classifyCompany(snap({ machine: 4 }), { stage: 'S2' }),
    classifyCompany(snap({ liveScore: 10, watchScore: 4, liveCount: 3, watchCount: 1 }), { stage: 'S2' }),
    classifyCompany(snap({ completenessStatus: 'Incomplete' })),
    classifyCompany(snap({ machine: null })),
    classifyCompany(null),
  ]
  for (const r of cases) assert.equal(r.ruleVersion, GIS_VERSION)
})

// ─── Summary ─────────────────────────────────────────────────────────────────

console.log()
if (fail === 0) {
  console.log(`All ${pass} GIS tests passed.`)
  process.exit(0)
} else {
  console.error(`${fail} test(s) FAILED out of ${pass + fail}`)
  process.exit(1)
}
