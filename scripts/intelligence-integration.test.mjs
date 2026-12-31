// intelligence-integration.test.mjs — Task 3.4 engine integration tests
// Tests the full pipeline: sparkRowsFromRecord → intelligenceSnapshot → classifyFromRecord
// via the two-bucket classifyFromRecord() facade in company-classifier.mjs
import assert from 'node:assert/strict'
import { classifyFromRecord, CLASSIFIER_VERSION } from '../src/domain/intelligence/company-classifier.mjs'

// ─── Helpers ─────────────────────────────────────────────────────────────────

const PLUG_CODES = 'MACHINE'.split('').flatMap(l => [1,2,3].map(n => l+n))
const STAGES = ['S1', 'S2', null]

// Build a minimal plugs object: code → [status]
function makePlug(overrides = {}, defaultStatus = 'Neutral') {
  const plugs = {}
  for (const code of PLUG_CODES) plugs[code] = [overrides[code] ?? defaultStatus]
  return plugs
}

// Build a valid machine array: 7 dimensions, each [rating]
// machineTotal = rating * sum([10,10,15,20,15,10,20]) / 50 = rating * 100 / 50 = rating * 2
function makeMachine(rating = 3) {
  return Array.from({ length: 7 }, () => [rating])
}

// Build a valid cylinders array: 4 active cylinders, each [a, b]
// cylinderScore = sum(3*a + 2*b) * 4 / (10 * 4) = sum(3*a + 2*b) / 10
function makeCylinders(a = 4, b = 3) {
  return Array.from({ length: 4 }, () => [a, b])
}

// Build a full valid synthetic record
function makeRecord(opts = {}) {
  const {
    plugOverrides = {},
    defaultStatus = 'Neutral',
    machineRating = 3,
    cylA = 4,
    cylB = 3,
    stage = 'S2',
    machine = makeMachine(machineRating),
    cylinders = makeCylinders(cylA, cylB),
    criticalRisk,
    ticker = 'TESTCO',
  } = opts
  const rec = {
    ticker,
    machine,
    cylinders,
    plugs: makePlug(plugOverrides, defaultStatus),
  }
  if (stage !== undefined) rec.weekly = { stage }
  if (criticalRisk !== undefined) rec.criticalRisk = criticalRisk
  return rec
}

// Growth record: machineRating=4 → machine=8, cylA=4,cylB=4 → cyl=8
// Both >= 6, so bucket=Growth
function makeGrowthRecord(stage = 'S2') {
  return makeRecord({ machineRating: 4, cylA: 4, cylB: 4, stage })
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

console.log('\nTask 3.4 — Intelligence Integration tests (two-bucket classification)\n')

// ─── T01: Scale — 150 synthetic records complete without error ────────────────

test('T01: Scale — 150 synthetic records complete without error', () => {
  for (let i = 0; i < 150; i++) {
    const liveCount = i % 8
    const watchCount = (i * 3) % 8
    const adverseCount = (i * 2) % 5
    const plugOverrides = {}
    let assigned = 0
    for (const code of PLUG_CODES) {
      if (assigned < liveCount) { plugOverrides[code] = 'Live'; assigned++ }
      else if (assigned < liveCount + watchCount) { plugOverrides[code] = 'Watch'; assigned++ }
      else if (assigned < liveCount + watchCount + adverseCount) { plugOverrides[code] = 'Adverse'; assigned++ }
    }
    const machineRating = 1 + (i % 5)
    const stage = STAGES[i % 3]
    const rec = makeRecord({ plugOverrides, machineRating, stage })
    const result = classifyFromRecord(rec)
    assert.ok(result !== null, `result ${i} is null`)
    assert.ok(typeof result.bucket === 'string', `bucket missing at ${i}`)
    assert.ok(result.snapshot !== null, `snapshot null at ${i}`)
    assert.ok(
      result.bucket === 'Growth' || result.bucket === 'TurnaroundCandidate' || result.bucket === 'Excluded',
      `unexpected bucket '${result.bucket}' at ${i}`,
    )
  }
})

// ─── T02: Determinism — same record → identical JSON output ──────────────────

test('T02: Determinism — same record produces identical JSON output', () => {
  const rec = makeGrowthRecord()
  const r1 = classifyFromRecord(rec)
  const r2 = classifyFromRecord(rec)
  assert.equal(JSON.stringify(r1), JSON.stringify(r2))
})

// ─── T03: Status normalization — Both/Upcoming/Emerging → Watch ──────────────

test('T03: Status normalization — Both/Upcoming/Emerging treated as Watch', () => {
  const plugOverrides = {
    M1: 'Both',    // → Watch
    M2: 'Upcoming', // → Watch
    M3: 'Emerging', // → Watch
  }
  const rec = makeRecord({ plugOverrides, machineRating: 3, stage: 'S2' })
  const result = classifyFromRecord(rec)
  assert.ok(result.snapshot.watchCount >= 3,
    `expected watchCount >= 3 from Both/Upcoming/Emerging, got ${result.snapshot.watchCount}`)
})

// ─── T04: Status normalization — Inactive/Expired/Unverified → Neutral ───────

test('T04: Status normalization — Inactive/Expired/Unverified treated as Neutral', () => {
  const plugOverrides = {
    M1: 'Inactive',
    M2: 'Expired',
    M3: 'Unverified',
    H1: 'N/A',
  }
  const rec = makeRecord({ plugOverrides, machineRating: 3, stage: 'S2' })
  const result = classifyFromRecord(rec)
  assert.ok(result.snapshot.watchCount === 0,
    `watchCount should be 0, got ${result.snapshot.watchCount}`)
  assert.ok(result.snapshot.liveCount === 0,
    `liveCount should be 0, got ${result.snapshot.liveCount}`)
  assert.ok(result.snapshot.adverseCount === 0,
    `adverseCount should be 0, got ${result.snapshot.adverseCount}`)
})

// ─── T05: Growth — machine=8, cyl=8, stage=S2 → eligible ────────────────────

test('T05: Growth — machine>=6 AND cyl>=6 AND stage=S2 → bucket=Growth, eligible=true', () => {
  // machineRating=4 → machine=8; cylA=4,cylB=4 → cyl=8
  const rec = makeGrowthRecord('S2')
  const result = classifyFromRecord(rec)
  assert.equal(result.bucket, 'Growth', `expected Growth, got ${result.bucket}`)
  assert.equal(result.winnerPortfolioEligible, true, 'S2 Growth must be winnerPortfolioEligible')
  assert.equal(result.reason, 'GROWTH')
})

// ─── T06: Growth stage gate — stage=null → not eligible ──────────────────────

test('T06: Growth stage gate — machine>=6 AND cyl>=6 AND stage=null → eligible=false', () => {
  const rec = makeGrowthRecord(null)
  const result = classifyFromRecord(rec)
  assert.equal(result.bucket, 'Growth', `expected Growth, got ${result.bucket}`)
  assert.equal(result.winnerPortfolioEligible, false, 'null stage must not be eligible')
})

// ─── T07: Growth stage gate — stage=S1 → not eligible ───────────────────────

test('T07: Growth stage gate — machine>=6 AND cyl>=6 AND stage=S1 → eligible=false', () => {
  const rec = makeGrowthRecord('S1')
  const result = classifyFromRecord(rec)
  assert.equal(result.bucket, 'Growth', `expected Growth, got ${result.bucket}`)
  assert.equal(result.winnerPortfolioEligible, false, 'S1 stage must not be eligible')
})

// ─── T08: TurnaroundCandidate — machine<6, cyl>=6 ────────────────────────────

test('T08: TurnaroundCandidate — machine<6 AND cyl>=6 AND stage=S2 → TurnaroundCandidate, eligible', () => {
  // machineRating=2 → machine=4 (<6); cylA=4,cylB=4 → cyl=8 (>=6)
  const rec = makeRecord({ machineRating: 2, cylA: 4, cylB: 4, stage: 'S2' })
  const result = classifyFromRecord(rec)
  assert.equal(result.bucket, 'TurnaroundCandidate', `expected TurnaroundCandidate, got ${result.bucket}`)
  assert.equal(result.winnerPortfolioEligible, true)
  assert.equal(result.reason, 'TURNAROUND_CANDIDATE')
})

// ─── T09: TurnaroundCandidate — both scores <6 ───────────────────────────────

test('T09: TurnaroundCandidate — machine<6 AND cyl<6 AND stage=S2 → TurnaroundCandidate, eligible', () => {
  // machineRating=2 → machine=4 (<6); cylA=2,cylB=2 → cyl=4 (<6)
  const rec = makeRecord({ machineRating: 2, cylA: 2, cylB: 2, stage: 'S2' })
  const result = classifyFromRecord(rec)
  assert.equal(result.bucket, 'TurnaroundCandidate', `expected TurnaroundCandidate, got ${result.bucket}`)
  assert.equal(result.winnerPortfolioEligible, true)
})

// ─── T10: Missing machine array → Excluded ───────────────────────────────────

test('T10: Missing machine → bucket=Excluded, reason=MISSING_FUNDAMENTAL_SCORE', () => {
  const rec = makeRecord({ machine: null, stage: 'S2' })
  const result = classifyFromRecord(rec)
  assert.equal(result.bucket, 'Excluded', `expected Excluded, got ${result.bucket}`)
  assert.equal(result.reason, 'MISSING_FUNDAMENTAL_SCORE')
  assert.equal(result.winnerPortfolioEligible, false)
})

// ─── T11: Missing cylinders → Excluded ───────────────────────────────────────

test('T11: Missing cylinders → bucket=Excluded, reason=MISSING_FUNDAMENTAL_SCORE', () => {
  const rec = makeRecord({ cylinders: null, stage: 'S2' })
  let result
  assert.doesNotThrow(() => { result = classifyFromRecord(rec) })
  assert.equal(result.bucket, 'Excluded', `expected Excluded, got ${result.bucket}`)
  assert.equal(result.reason, 'MISSING_FUNDAMENTAL_SCORE')
  assert.equal(result.winnerPortfolioEligible, false)
})

// ─── T12: Invalid record (null) → Excluded ───────────────────────────────────

test('T12: Invalid record (null) → bucket=Excluded, reason=INVALID_RECORD', () => {
  const result = classifyFromRecord(null)
  assert.equal(result.bucket, 'Excluded')
  assert.equal(result.reason, 'INVALID_RECORD')
  assert.equal(result.winnerPortfolioEligible, false)
  assert.equal(result.snapshot, null)
  assert.equal(result.ruleVersion, null)
})

// ─── T13: CriticalRisk propagation ───────────────────────────────────────────

test('T13: CriticalRisk — criticalRisk=true propagates to result', () => {
  const rec = makeRecord({ criticalRisk: true })
  const result = classifyFromRecord(rec)
  assert.equal(result.criticalRisk, true)
})

test('T13b: CriticalRisk — criticalRisk absent → result.criticalRisk === false', () => {
  const rec = makeGrowthRecord()
  const result = classifyFromRecord(rec)
  assert.equal(result.criticalRisk, false)
})

// ─── T14: ruleVersion is CLASSIFIER_VERSION ───────────────────────────────────

test('T14: ruleVersion — all valid paths emit CLASSIFIER_VERSION', () => {
  const cases = [
    makeGrowthRecord('S2'),
    makeGrowthRecord('S1'),
    makeGrowthRecord(null),
    makeRecord({ machineRating: 2, cylA: 2, cylB: 2, stage: 'S2' }),
    makeRecord({ machine: null }),
    makeRecord({ cylinders: null }),
  ]
  for (const v of cases) {
    const result = classifyFromRecord(v)
    assert.equal(result.ruleVersion, CLASSIFIER_VERSION,
      `expected CLASSIFIER_VERSION for valid record, got ${result.ruleVersion}`)
  }
  // Invalid record path emits null
  const invalid = classifyFromRecord(null)
  assert.equal(invalid.ruleVersion, null, 'INVALID_RECORD path must emit null ruleVersion')
})

// ─── T15: IPS is numeric for valid records, null for invalid ─────────────────

test('T15: IPS — numeric (finite) for valid Growth record', () => {
  const rec = makeGrowthRecord('S2')
  const result = classifyFromRecord(rec)
  assert.ok(typeof result.ips === 'number' && Number.isFinite(result.ips),
    `expected finite IPS number, got ${result.ips}`)
})

test('T15b: IPS — null for INVALID_RECORD (null input)', () => {
  const result = classifyFromRecord(null)
  assert.equal(result.ips, null, 'INVALID_RECORD must produce ips=null')
})

// ─── Summary ─────────────────────────────────────────────────────────────────

console.log()
if (fail === 0) {
  console.log(`All ${pass} intelligence integration tests passed.`)
  process.exit(0)
} else {
  console.error(`${fail} test(s) FAILED out of ${pass + fail}`)
  process.exit(1)
}

test('S2 with only Four Cylinders below six remains eligible',()=>{
 const r=makeRecord({machineRating:4,cylA:2,cylB:2,stage:'S2'})
 assert.equal(classifyFromRecord(r).winnerPortfolioEligible,true)
 assert.equal(classifyFromRecord(r,{stage:'S3'}).winnerPortfolioEligible,false)
})
