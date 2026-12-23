import {plugWeight, RULE_VERSION, PLUG_CODES} from './spark-weights.mjs'

export function calcSparkScores(rows) {
  if (!Array.isArray(rows)) throw new Error('rows must be an array')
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
  const completenessStatus = rows.length !== PLUG_CODES.length ? 'Invalid'
    : incomplete ? 'Incomplete'
    : 'Valid'
  return {
    liveCount, watchCount, adverseCount, neutralCount,
    liveScore, watchScore, adverseScore,
    ruleVersion: RULE_VERSION,
    completenessStatus,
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
