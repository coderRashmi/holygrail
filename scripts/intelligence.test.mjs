import assert from 'node:assert/strict'
import {calcSparkScores} from '../src/domain/intelligence/intelligence-engine.mjs'

const PLUGS = ['M1','M2','M3','A1','A2','A3','C1','C2','C3','H1','H2','H3','I1','I2','I3','N1','N2','N3','E1','E2','E3']
const rows = (status) => PLUGS.map(code => ({code, status}))

// --- Original 5 acceptance tests ---

// 1: All 21 plugs Live → liveScore 30
let r = calcSparkScores(rows('Live'))
assert.equal(r.liveScore, 30)
assert.equal(r.liveCount, 21)
assert.equal(r.watchScore, 0)
assert.equal(r.adverseScore, 0)
assert.equal(r.completenessStatus, 'Valid')
console.log('PASS 1: all 21 Live → liveScore 30')

// 2: All 21 plugs Watch → watchScore 15
r = calcSparkScores(rows('Watch'))
assert.equal(r.watchScore, 15)
assert.equal(r.watchCount, 21)
assert.equal(r.liveScore, 0)
assert.equal(r.adverseScore, 0)
assert.equal(r.completenessStatus, 'Valid')
console.log('PASS 2: all 21 Watch → watchScore 15')

// 3: All 21 plugs Adverse → adverseScore −30
r = calcSparkScores(rows('Adverse'))
assert.equal(r.adverseScore, -30)
assert.equal(r.adverseCount, 21)
assert.equal(r.liveScore, 0)
assert.equal(r.watchScore, 0)
assert.equal(r.completenessStatus, 'Valid')
console.log('PASS 3: all 21 Adverse → adverseScore -30')

// 4: All 21 plugs Neutral → all weighted scores zero
r = calcSparkScores(rows('Neutral'))
assert.equal(r.liveScore, 0)
assert.equal(r.watchScore, 0)
assert.equal(r.adverseScore, 0)
assert.equal(r.neutralCount, 21)
assert.equal(r.completenessStatus, 'Valid')
console.log('PASS 4: all 21 Neutral → all weighted scores zero')

// 5: High-impact Watch→Live (M2, weight 2):
//    watchScore decreases by 1 (2 × 0.5), liveScore increases by 2
const before5 = calcSparkScores(rows('Watch'))
const changed5 = PLUGS.map(code => ({code, status: code === 'M2' ? 'Live' : 'Watch'}))
const after5 = calcSparkScores(changed5)
assert.equal(after5.watchScore - before5.watchScore, -1)
assert.equal(after5.liveScore - before5.liveScore, 2)
console.log('PASS 5: high-impact M2 Watch→Live → watchScore -1, liveScore +2')

// --- Validation tests (PM correction) ---

// 6: Duplicate code → Invalid, all scores zeroed
// M1 at index 0 and again replacing M2 at index 1
const dupRows = PLUGS.map((code, i) => ({code: i === 1 ? 'M1' : code, status: 'Live'}))
r = calcSparkScores(dupRows)
assert.equal(r.completenessStatus, 'Invalid')
assert.equal(r.liveScore, 0)
assert.equal(r.watchScore, 0)
assert.equal(r.adverseScore, 0)
console.log('PASS 6: duplicate code → Invalid, scores zeroed')

// 7: Unknown code → Invalid, all scores zeroed
// Replace M1 with an unrecognised code
const unkRows = PLUGS.map((code, i) => ({code: i === 0 ? 'XX' : code, status: 'Live'}))
r = calcSparkScores(unkRows)
assert.equal(r.completenessStatus, 'Invalid')
assert.equal(r.liveScore, 0)
console.log('PASS 7: unknown code → Invalid, scores zeroed')

// 8: Missing canonical code even when row count is 21
// M1 is absent; M3 appears twice — 21 rows, all valid codes, but set is wrong
const missingM1 = PLUGS.map(code => ({code: code === 'M1' ? 'M3' : code, status: 'Live'}))
r = calcSparkScores(missingM1)
assert.equal(r.completenessStatus, 'Invalid')
assert.equal(r.liveScore, 0)
console.log('PASS 8: missing canonical code (M1 absent, M3 doubled, still 21 rows) → Invalid')

// 9: Standard-weight Watch→Live (H1, weight 1):
//    watchScore decreases by 0.5 (1 × 0.5), liveScore increases by 1
const before9 = calcSparkScores(rows('Watch'))
const changed9 = PLUGS.map(code => ({code, status: code === 'H1' ? 'Live' : 'Watch'}))
const after9 = calcSparkScores(changed9)
assert.equal(after9.watchScore - before9.watchScore, -0.5)
assert.equal(after9.liveScore - before9.liveScore, 1)
console.log('PASS 9: standard-weight H1 Watch→Live → watchScore -0.5, liveScore +1')

console.log('\nAll 9 intelligence engine acceptance tests passed.')
