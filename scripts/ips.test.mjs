// ips.test.mjs — IPS Engine unit tests (Task 3.3)
import assert from 'node:assert/strict'
import { calcIPS, rankByIPS, IPS_VERSION } from '../src/domain/intelligence/ips-engine.mjs'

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

console.log('\nTask 3.3 — IPS Engine tests\n')

// ─── calcIPS ─────────────────────────────────────────────────────────────────

// T01: Valid positive IPS
test('T01: calcIPS — live=9, watch=4.5, adverse=-2 → 11.5', () => {
  const snap = { weightedLiveScore: 9, weightedWatchScore: 4.5, weightedAdverseScore: -2 }
  assert.equal(calcIPS(snap), 11.5)
})

// T02: All-zero IPS
test('T02: calcIPS — all-zero scores → 0', () => {
  const snap = { weightedLiveScore: 0, weightedWatchScore: 0, weightedAdverseScore: 0 }
  assert.equal(calcIPS(snap), 0)
})

// T03: Negative IPS
test('T03: calcIPS — adverse-only → negative IPS', () => {
  const snap = { weightedLiveScore: 0, weightedWatchScore: 0, weightedAdverseScore: -10 }
  assert.equal(calcIPS(snap), -10)
})

// T04: Null snapshot → null
test('T04: calcIPS — null snapshot → null', () => {
  assert.equal(calcIPS(null), null)
})

// T05: Missing weightedLiveScore → null
test('T05: calcIPS — missing weightedLiveScore → null', () => {
  const snap = { weightedWatchScore: 3, weightedAdverseScore: -1 }
  assert.equal(calcIPS(snap), null)
})

// T06: NaN weightedWatchScore → null
test('T06: calcIPS — NaN weightedWatchScore → null', () => {
  const snap = { weightedLiveScore: 5, weightedWatchScore: NaN, weightedAdverseScore: -2 }
  assert.equal(calcIPS(snap), null)
})

// ─── rankByIPS ───────────────────────────────────────────────────────────────

// T07: 3 companies, correct IPR (1, 2, 3) assigned
test('T07: rankByIPS — 3 companies assigned IPR 1, 2, 3', () => {
  const companies = [
    { ticker: 'C', ips: 5 },
    { ticker: 'A', ips: 15 },
    { ticker: 'B', ips: 10 },
  ]
  const result = rankByIPS(companies)
  assert.equal(result.length, 3)
  assert.equal(result[0].ticker, 'A')
  assert.equal(result[0].ipr, 1)
  assert.equal(result[1].ticker, 'B')
  assert.equal(result[1].ipr, 2)
  assert.equal(result[2].ticker, 'C')
  assert.equal(result[2].ipr, 3)
})

// T08: Ties → sorted by ticker ascending
test('T08: rankByIPS — ties sorted by ticker ascending', () => {
  const companies = [
    { ticker: 'ZETA', ips: 10 },
    { ticker: 'ALPHA', ips: 10 },
    { ticker: 'BETA', ips: 10 },
  ]
  const result = rankByIPS(companies)
  assert.equal(result[0].ticker, 'ALPHA')
  assert.equal(result[0].ipr, 1)
  assert.equal(result[1].ticker, 'BETA')
  assert.equal(result[1].ipr, 2)
  assert.equal(result[2].ticker, 'ZETA')
  assert.equal(result[2].ipr, 3)
})

// T09: Missing IPS → ranked last, ipr=null
test('T09: rankByIPS — null IPS ranked last with ipr=null', () => {
  const companies = [
    { ticker: 'GOOD', ips: 5 },
    { ticker: 'MISS', ips: null },
  ]
  const result = rankByIPS(companies)
  assert.equal(result[0].ticker, 'GOOD')
  assert.equal(result[0].ipr, 1)
  assert.equal(result[1].ticker, 'MISS')
  assert.equal(result[1].ipr, null)
})

// T10: Empty array → empty result
test('T10: rankByIPS — empty array returns empty array', () => {
  const result = rankByIPS([])
  assert.equal(result.length, 0)
  assert.ok(Array.isArray(result))
})

// T11: Tier independence — IPRs start at 1 for each call
test('T11: rankByIPS — tier independence, IPR starts at 1 per call', () => {
  const growth = [{ ticker: 'G1', ips: 20 }, { ticker: 'G2', ips: 10 }]
  const turnaround = [{ ticker: 'T1', ips: 5 }]
  const r1 = rankByIPS(growth)
  const r2 = rankByIPS(turnaround)
  assert.equal(r1[0].ipr, 1)
  assert.equal(r1[1].ipr, 2)
  assert.equal(r2[0].ipr, 1, 'IPR must reset to 1 for a separate bucket call')
})

// T12: Does not mutate input array
test('T12: rankByIPS — does not mutate the input array', () => {
  const companies = [
    { ticker: 'Z', ips: 1 },
    { ticker: 'A', ips: 20 },
  ]
  const original = JSON.stringify(companies)
  rankByIPS(companies)
  assert.equal(JSON.stringify(companies), original, 'input array must not be mutated')
})

// ─── Summary ─────────────────────────────────────────────────────────────────

console.log()
if (fail === 0) {
  console.log(`All ${pass} IPS engine tests passed.`)
  process.exit(0)
} else {
  console.error(`${fail} test(s) FAILED out of ${pass + fail}`)
  process.exit(1)
}
