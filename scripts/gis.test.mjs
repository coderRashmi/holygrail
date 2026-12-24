// GIS Engine — acceptance + composition tests (Task 3.2)
import assert from 'node:assert/strict'
import { calcGisSignal, classifyCompany } from '../src/domain/intelligence/gis-engine.mjs'
import { GIS_SIGNAL, CLASSIFICATION, GIS_VERSION } from '../src/domain/intelligence/gis-rules.mjs'
import { intelligenceSnapshot } from '../src/domain/intelligence/intelligence-engine.mjs'
import { PLUG_CODES } from '../src/domain/intelligence/spark-weights.mjs'

// ─── Synthetic snapshot helpers (unit tests only) ────────────────────────────
// Use weightedLiveScore / weightedWatchScore / weightedAdverseScore to match
// the canonical field names emitted by intelligenceSnapshot().
const BASE = Object.freeze({
  completenessStatus: 'Valid',
  machine: 7,
  cylinders: 7,
  weightedLiveScore: 8,
  weightedWatchScore: 10,
  weightedAdverseScore: 0,
  liveCount: 4,
  watchCount: 2,
  adverseCount: 0,
  neutralCount: 15,
})

function snap(overrides) { return { ...BASE, ...overrides } }

// ─── Composition helpers ─────────────────────────────────────────────────────
// Build 21 canonical plug rows — Neutral by default, overrides set specific statuses.
function makePlugRows(overrides = {}) {
  return PLUG_CODES.map(code => ({ code, status: overrides[code] ?? 'Neutral' }))
}

// Build a full intelligenceSnapshot from actual plug rows + meta.
// This is the canonical Task 3.1 → Task 3.2 composition path.
function makeSnapshot(meta, plugOverrides = {}) {
  return intelligenceSnapshot(meta, makePlugRows(plugOverrides))
}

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
    snap({ weightedLiveScore: 12, weightedWatchScore: 6, liveCount: 3, watchCount: 2 }),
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
    snap({ machine: 8, cylinders: 9, weightedLiveScore: 10, weightedWatchScore: 4, liveCount: 3, watchCount: 1 }),
    { stage: 'S2' },
  )
  assert.equal(r.classification, CLASSIFICATION.COMPOUNDER)
  assert.equal(r.signal, GIS_SIGNAL.GROWTH_EXECUTION)
})

// ─── Classification: Compounder (Established Growth, zero Watch) ─────────────

test('T09: Compounder (EG) — zero watchScore, liveCount 4, MACHINE 8, Cyl 7', () => {
  const r = classifyCompany(
    snap({ machine: 8, cylinders: 7, weightedLiveScore: 10, weightedWatchScore: 0, liveCount: 4, watchCount: 0 }),
    { stage: 'S2' },
  )
  assert.equal(r.classification, CLASSIFICATION.COMPOUNDER)
  assert.equal(r.signal, GIS_SIGNAL.ESTABLISHED_GROWTH)
  assert.equal(r.fundamentalEligible, true)
  assert.equal(r.winnerPortfolioEligible, true)
})

test('T10: Compounder (EG) — zero watchScore, liveCount exactly 3', () => {
  const r = classifyCompany(
    snap({ machine: 7, cylinders: 6, weightedLiveScore: 6, weightedWatchScore: 0, liveCount: 3, watchCount: 0 }),
    { stage: 'S2' },
  )
  assert.equal(r.classification, CLASSIFICATION.COMPOUNDER)
  assert.equal(r.signal, GIS_SIGNAL.ESTABLISHED_GROWTH)
})

// ─── Classification: Turnaround ───────────────────────────────────────────────

test('T11: Turnaround — MACHINE 4, Cyl 8, PGI, Stage S2', () => {
  const r = classifyCompany(snap({ machine: 4, cylinders: 8 }), { stage: 'S2' })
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
    snap({ weightedLiveScore: 6, weightedWatchScore: 8, liveCount: 3 }),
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
    snap({ weightedLiveScore: 6, weightedWatchScore: 2, liveCount: 2 }),
    { stage: 'S2' },
  )
  assert.equal(r.classification, CLASSIFICATION.UNCLASSIFIED)
  assert.equal(r.signal, GIS_SIGNAL.INSUFFICIENT_MOMENTUM)
  assert.equal(r.reason, 'INSUFFICIENT_MOMENTUM')
})

test('T17: Unclassified — MACHINE 5, Cyl 7, Growth Execution (below threshold)', () => {
  const r = classifyCompany(
    snap({ machine: 5, cylinders: 7, weightedLiveScore: 10, weightedWatchScore: 4, liveCount: 3, watchCount: 1 }),
    { stage: 'S2' },
  )
  assert.equal(r.classification, CLASSIFICATION.UNCLASSIFIED)
  assert.equal(r.signal, GIS_SIGNAL.GROWTH_EXECUTION)
  assert.equal(r.reason, 'BELOW_ELIGIBILITY_THRESHOLD')
  assert.equal(r.winnerPortfolioEligible, false)
})

test('T18: Unclassified — EO with Stage S2 does not qualify for Winner Portfolio', () => {
  const r = classifyCompany(
    snap({ weightedLiveScore: 4, weightedWatchScore: 8, liveCount: 3 }),
    { stage: 'S2' },
  )
  assert.equal(r.classification, CLASSIFICATION.UNCLASSIFIED)
  assert.equal(r.winnerPortfolioEligible, false)
})

// ─── Live Count Boundaries ───────────────────────────────────────────────────

test('T19: liveCount 4, watch > live → PGI (not EO)', () => {
  const { signal } = calcGisSignal(snap({ weightedLiveScore: 4, weightedWatchScore: 6, liveCount: 4 }))
  assert.equal(signal, GIS_SIGNAL.POTENTIAL_GROWTH_INFLECTION)
})

test('T20: liveCount 3, watch > live → EO (not PGI)', () => {
  const { signal } = calcGisSignal(snap({ weightedLiveScore: 4, weightedWatchScore: 6, liveCount: 3 }))
  assert.equal(signal, GIS_SIGNAL.EMERGING_OPPORTUNITY)
})

test('T21: liveCount 2, watch > live → EO', () => {
  const { signal } = calcGisSignal(snap({ weightedLiveScore: 2, weightedWatchScore: 6, liveCount: 2 }))
  assert.equal(signal, GIS_SIGNAL.EMERGING_OPPORTUNITY)
})

test('T22: liveCount 3, live >= watch → GE or EG (not IM)', () => {
  const { signal } = calcGisSignal(snap({ weightedLiveScore: 8, weightedWatchScore: 4, liveCount: 3, watchCount: 1 }))
  assert.equal(signal, GIS_SIGNAL.GROWTH_EXECUTION)
})

test('T23: liveCount 2, live >= watch → IM', () => {
  const { signal } = calcGisSignal(snap({ weightedLiveScore: 6, weightedWatchScore: 2, liveCount: 2 }))
  assert.equal(signal, GIS_SIGNAL.INSUFFICIENT_MOMENTUM)
})

// ─── Equality: liveScore == watchScore ───────────────────────────────────────

test('T24: weightedLiveScore equals weightedWatchScore → not PGI → eligible for Compounder', () => {
  const r = classifyCompany(
    snap({ weightedLiveScore: 8, weightedWatchScore: 8, liveCount: 4, watchCount: 2 }),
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

// ─── Missing / Non-finite Fundamental Scores ─────────────────────────────────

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

// ─── Missing / Non-finite Weighted Score Fields ───────────────────────────────

test('T30b: weightedLiveScore undefined → INVALID_SNAPSHOT (not silent misclassification)', () => {
  const { weightedLiveScore: _s, ...noScore } = snap()
  const r = classifyCompany(noScore, { stage: 'S2' })
  // Must not silently classify as Insufficient Momentum
  assert.notEqual(r.classification, CLASSIFICATION.TURNAROUND)
  assert.notEqual(r.classification, CLASSIFICATION.ACCELERATOR)
  assert.notEqual(r.classification, CLASSIFICATION.COMPOUNDER)
  assert.equal(r.classification, CLASSIFICATION.UNCLASSIFIED)
  assert.equal(r.reason, 'INVALID_SNAPSHOT')
})

test('T30c: weightedWatchScore NaN → INVALID_SNAPSHOT', () => {
  const r = classifyCompany(snap({ weightedWatchScore: NaN }), { stage: 'S2' })
  assert.equal(r.classification, CLASSIFICATION.UNCLASSIFIED)
  assert.equal(r.reason, 'INVALID_SNAPSHOT')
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
    snap({ weightedLiveScore: 10, weightedWatchScore: 4, liveCount: 3, watchCount: 1 }),
    { stage: 'S2' },
  )
  const after = classifyCompany(
    snap({ weightedLiveScore: 6, weightedWatchScore: 2, liveCount: 2, watchCount: 1 }),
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
    classifyCompany(snap({ weightedLiveScore: 10, weightedWatchScore: 4, liveCount: 3, watchCount: 1 }), { stage: 'S2' }),
    classifyCompany(snap({ completenessStatus: 'Incomplete' })),
    classifyCompany(snap({ machine: null })),
    classifyCompany(null),
  ]
  for (const r of cases) assert.equal(r.ruleVersion, GIS_VERSION)
})

// ═══════════════════════════════════════════════════════════════════════════════
// COMPOSITION TESTS — Task 3.1 intelligenceSnapshot() → Task 3.2 classifyCompany()
// These use actual 21-plug rows and the canonical snapshot contract.
// ═══════════════════════════════════════════════════════════════════════════════

console.log('\n── Composition tests (intelligenceSnapshot → classifyCompany) ──\n')

// Weight reference:
//   HIGH_IMPACT (weight 2): M2, A3, C1, C2, C3, N1, N2, N3, E1
//   STANDARD (weight 1): M1, M3, A1, A2, H1, H2, H3, I1, I2, I3, E2, E3
//
// Live plug contributes its weight; Watch contributes weight * 0.5; Adverse −weight.

test('CT-IF: intelligenceSnapshot emits weightedLiveScore, not liveScore', () => {
  const snap = makeSnapshot({ machine: 7, cylinders: 7 }, { M1: 'Live' })
  assert.ok('weightedLiveScore' in snap, 'missing weightedLiveScore')
  assert.ok(!('liveScore' in snap), 'liveScore should not exist in snapshot contract')
  assert.ok('weightedWatchScore' in snap)
  assert.ok('weightedAdverseScore' in snap)
  assert.ok('machine' in snap)
  assert.ok('cylinders' in snap)
})

test('CT01: Accelerator via 21 plug rows — 4 std Live (score 4) + 5 HI Watch (score 5)', () => {
  // M1,M3,H1,H2 Live → liveScore=4, liveCount=4
  // M2,A3,C1,C2,C3 Watch → watchScore = 1+1+1+1+1 = 5
  // watchScore 5 > liveScore 4, liveCount 4 → PGI → Accelerator
  const snap = makeSnapshot(
    { machine: 7, cylinders: 7 },
    { M1: 'Live', M3: 'Live', H1: 'Live', H2: 'Live', M2: 'Watch', A3: 'Watch', C1: 'Watch', C2: 'Watch', C3: 'Watch' },
  )
  assert.equal(snap.completenessStatus, 'Valid')
  assert.equal(snap.weightedLiveScore, 4)
  assert.equal(snap.weightedWatchScore, 5)
  assert.equal(snap.liveCount, 4)
  const r = classifyCompany(snap, { stage: 'S2' })
  assert.equal(r.classification, CLASSIFICATION.ACCELERATOR)
  assert.equal(r.signal, GIS_SIGNAL.POTENTIAL_GROWTH_INFLECTION)
  assert.equal(r.winnerPortfolioEligible, true)
})

test('CT02: Compounder (Growth Execution) via 21 plug rows — 4 HI Live + 2 std Watch', () => {
  // M2,A3,C1,C2 Live → liveScore = 2+2+2+2 = 8, liveCount=4
  // M1,M3 Watch → watchScore = 0.5+0.5 = 1, watchCount=2
  // liveScore 8 >= watchScore 1, liveCount 4 >= 3, watchScore > 0 → GE → Compounder
  const snap = makeSnapshot(
    { machine: 7, cylinders: 7 },
    { M2: 'Live', A3: 'Live', C1: 'Live', C2: 'Live', M1: 'Watch', M3: 'Watch' },
  )
  assert.equal(snap.weightedLiveScore, 8)
  assert.equal(snap.weightedWatchScore, 1)
  assert.equal(snap.liveCount, 4)
  assert.equal(snap.watchCount, 2)
  const r = classifyCompany(snap, { stage: 'S2' })
  assert.equal(r.classification, CLASSIFICATION.COMPOUNDER)
  assert.equal(r.signal, GIS_SIGNAL.GROWTH_EXECUTION)
  assert.equal(r.winnerPortfolioEligible, true)
})

test('CT03: Compounder (Established Growth) via 21 plug rows — 4 HI Live, zero Watch', () => {
  // M2,A3,C1,C2 Live → liveScore=8, liveCount=4; no Watch → watchScore=0
  // liveScore >= watchScore, liveCount >= 3, watchScore == 0 → EG → Compounder
  const snap = makeSnapshot(
    { machine: 8, cylinders: 7 },
    { M2: 'Live', A3: 'Live', C1: 'Live', C2: 'Live' },
  )
  assert.equal(snap.weightedWatchScore, 0)
  assert.equal(snap.watchCount, 0)
  const r = classifyCompany(snap, { stage: 'S2' })
  assert.equal(r.classification, CLASSIFICATION.COMPOUNDER)
  assert.equal(r.signal, GIS_SIGNAL.ESTABLISHED_GROWTH)
  assert.equal(r.winnerPortfolioEligible, true)
})

test('CT04: Turnaround via 21 plug rows — PGI signal but MACHINE 4 (below threshold)', () => {
  // Same plug config as CT01 → PGI; MACHINE 4 < 6 → Turnaround
  const snap = makeSnapshot(
    { machine: 4, cylinders: 9 },
    { M1: 'Live', M3: 'Live', H1: 'Live', H2: 'Live', M2: 'Watch', A3: 'Watch', C1: 'Watch', C2: 'Watch', C3: 'Watch' },
  )
  const r = classifyCompany(snap, { stage: 'S2' })
  assert.equal(r.classification, CLASSIFICATION.TURNAROUND)
  assert.equal(r.signal, GIS_SIGNAL.POTENTIAL_GROWTH_INFLECTION)
  assert.equal(r.fundamentalEligible, true)
  assert.equal(r.winnerPortfolioEligible, true)
})

test('CT05: Unclassified (Emerging Opportunity) via 21 plug rows — liveCount 3, watch > live', () => {
  // M1,M3,H1 Live → liveScore=3, liveCount=3
  // M2,A3,C1,C2,C3 Watch → watchScore=5
  // watchScore 5 > liveScore 3, liveCount 3 < 4 → EO → Unclassified
  const snap = makeSnapshot(
    { machine: 8, cylinders: 8 },
    { M1: 'Live', M3: 'Live', H1: 'Live', M2: 'Watch', A3: 'Watch', C1: 'Watch', C2: 'Watch', C3: 'Watch' },
  )
  assert.equal(snap.liveCount, 3)
  const r = classifyCompany(snap, { stage: 'S2' })
  assert.equal(r.classification, CLASSIFICATION.UNCLASSIFIED)
  assert.equal(r.signal, GIS_SIGNAL.EMERGING_OPPORTUNITY)
  assert.equal(r.winnerPortfolioEligible, false)
})

test('CT06: Stage 2 gate via composition — Accelerator qualified only when stage S2', () => {
  const rows = { M1: 'Live', M3: 'Live', H1: 'Live', H2: 'Live', M2: 'Watch', A3: 'Watch', C1: 'Watch', C2: 'Watch', C3: 'Watch' }
  const meta = { machine: 7, cylinders: 7 }
  const rS2 = classifyCompany(makeSnapshot(meta, rows), { stage: 'S2' })
  const rS1 = classifyCompany(makeSnapshot(meta, rows), { stage: 'S1' })
  const rNull = classifyCompany(makeSnapshot(meta, rows), { stage: null })
  assert.equal(rS2.winnerPortfolioEligible, true,  'S2 must qualify')
  assert.equal(rS1.winnerPortfolioEligible, false, 'S1 must not qualify')
  assert.equal(rNull.winnerPortfolioEligible, false, 'null stage must not qualify')
  assert.equal(rS2.classification, CLASSIFICATION.ACCELERATOR)
  assert.equal(rS1.classification, CLASSIFICATION.ACCELERATOR, 'classification unaffected by stage')
})

test('CT07: Compounder min-boundary — liveCount exactly 3, one Watch plug', () => {
  // M2,A3,C1 Live → liveScore=6, liveCount=3; M1 Watch → watchScore=0.5
  // liveScore >= watchScore, liveCount == 3 (minimum) → GE → Compounder
  const snap = makeSnapshot(
    { machine: 6, cylinders: 6 },
    { M2: 'Live', A3: 'Live', C1: 'Live', M1: 'Watch' },
  )
  assert.equal(snap.liveCount, 3)
  const r = classifyCompany(snap, { stage: 'S2' })
  assert.equal(r.classification, CLASSIFICATION.COMPOUNDER)
  assert.equal(r.signal, GIS_SIGNAL.GROWTH_EXECUTION)
})

test('CT08: Adverse plugs do not affect GIS classification — only Live and Watch scores matter', () => {
  // M2,A3,C1,C2 Live → liveScore=8; M1,M3 Watch → watchScore=1
  // E1,N1 Adverse → adverseScore=-4 (should not affect classification)
  const snap = makeSnapshot(
    { machine: 7, cylinders: 7 },
    { M2: 'Live', A3: 'Live', C1: 'Live', C2: 'Live', M1: 'Watch', M3: 'Watch', E1: 'Adverse', N1: 'Adverse' },
  )
  assert.ok(snap.weightedAdverseScore < 0)
  const r = classifyCompany(snap, { stage: 'S2' })
  assert.equal(r.classification, CLASSIFICATION.COMPOUNDER)
  assert.equal(r.signal, GIS_SIGNAL.GROWTH_EXECUTION)
})

// ─── Summary ─────────────────────────────────────────────────────────────────

console.log()
if (fail === 0) {
  console.log(`All ${pass} GIS tests passed (${pass - 8} unit + 8 composition).`)
  process.exit(0)
} else {
  console.error(`${fail} test(s) FAILED out of ${pass + fail}`)
  process.exit(1)
}
