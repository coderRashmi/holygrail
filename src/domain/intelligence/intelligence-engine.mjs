// Recalculation: invoking calcSparkScores with the latest sparkSnapshot(v).rows always
// reflects the current assessment. Application-level triggering and shared snapshot
// consumption across consumers are not yet wired — deferred to a later Task 003 checkpoint.
import {plugWeight, RULE_VERSION, PLUG_CODES} from './spark-weights.mjs'

const KNOWN_CODES = new Set(PLUG_CODES)

const INVALID_RESULT = Object.freeze({
  liveCount: 0, watchCount: 0, adverseCount: 0, neutralCount: 0,
  liveScore: 0, watchScore: 0, adverseScore: 0,
  ruleVersion: RULE_VERSION,
  completenessStatus: 'Invalid',
})

export function calcSparkScores(rows) {
  if (!Array.isArray(rows)) throw new Error('rows must be an array')

  // Require exactly 21 rows with all canonical codes present, each exactly once.
  // Unknown or duplicate codes are not silently tolerated: they invalidate the dataset.
  const seen = new Set()
  let unknownCode = false, duplicateCode = false
  for (const row of rows) {
    if (!KNOWN_CODES.has(row.code)) unknownCode = true
    else if (seen.has(row.code)) duplicateCode = true
    else seen.add(row.code)
  }
  if (rows.length !== PLUG_CODES.length || unknownCode || duplicateCode || seen.size !== PLUG_CODES.length) {
    return {...INVALID_RESULT}
  }

  let liveCount = 0, watchCount = 0, adverseCount = 0, neutralCount = 0
  let liveScore = 0, watchScore = 0, adverseScore = 0
  let incomplete = false
  for (const row of rows) {
    const w = plugWeight(row.code)
    if (row.status === 'Live') { liveCount++; liveScore += w }
    else if (row.status === 'Watch') { watchCount++; watchScore += w * 0.5 }
    else if (row.status === 'Adverse') { adverseCount++; adverseScore -= w }
    else if (row.status === 'Neutral') neutralCount++
    else incomplete = true
  }
  return {
    liveCount, watchCount, adverseCount, neutralCount,
    liveScore, watchScore, adverseScore,
    ruleVersion: RULE_VERSION,
    completenessStatus: incomplete ? 'Incomplete' : 'Valid',
  }
}

export function intelligenceSnapshot(meta, rows) {
  const s = calcSparkScores(rows)
  return {
    company: meta.company ?? null,
    ticker: meta.ticker ?? null,
    period: meta.period ?? null,
    machine: meta.machine ?? null,
    cylinders: meta.cylinders ?? null,
    liveCount: s.liveCount,
    watchCount: s.watchCount,
    adverseCount: s.adverseCount,
    neutralCount: s.neutralCount,
    weightedLiveScore: s.liveScore,
    weightedWatchScore: s.watchScore,
    weightedAdverseScore: s.adverseScore,
    ruleVersion: s.ruleVersion,
    completenessStatus: s.completenessStatus,
  }
}
