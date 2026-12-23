import assert from 'node:assert/strict'
import {calcSparkScores} from '../src/domain/intelligence/intelligence-engine.mjs'

const PLUGS = ['M1','M2','M3','A1','A2','A3','C1','C2','C3','H1','H2','H3','I1','I2','I3','N1','N2','N3','E1','E2','E3']
const rows = (status) => PLUGS.map(code => ({code, status}))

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
const before = calcSparkScores(rows('Watch'))
const changed = PLUGS.map(code => ({code, status: code === 'M2' ? 'Live' : 'Watch'}))
const after = calcSparkScores(changed)
assert.equal(after.watchScore - before.watchScore, -1)
assert.equal(after.liveScore - before.liveScore, 2)
console.log('PASS 5: high-impact M2 Watch→Live → watchScore -1, liveScore +2')

console.log('\nAll 5 intelligence engine acceptance tests passed.')
