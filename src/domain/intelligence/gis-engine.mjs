import {
  GIS_VERSION, GIS_SIGNAL, CLASSIFICATION,
  MACHINE_THRESHOLD, CYLINDERS_THRESHOLD,
  LIVE_COUNT_MIN_PGI, LIVE_COUNT_MIN_COMPOUNDER, STAGE_2,
} from './gis-rules.mjs'

// Derives the categorical GIS signal from a spark plug snapshot.
// Mirrors the formula in winner-v2 (watch > live → PGI or EO; else GE / EG / IM).
export function calcGisSignal(snapshot) {
  const { liveScore, watchScore, liveCount } = snapshot
  if (watchScore > liveScore) {
    return {
      signal: liveCount >= LIVE_COUNT_MIN_PGI
        ? GIS_SIGNAL.POTENTIAL_GROWTH_INFLECTION
        : GIS_SIGNAL.EMERGING_OPPORTUNITY,
    }
  }
  if (liveCount >= LIVE_COUNT_MIN_COMPOUNDER) {
    return {
      signal: watchScore > 0
        ? GIS_SIGNAL.GROWTH_EXECUTION
        : GIS_SIGNAL.ESTABLISHED_GROWTH,
    }
  }
  return { signal: GIS_SIGNAL.INSUFFICIENT_MOMENTUM }
}

// Classifies a company from its intelligence snapshot + technical stage.
// snapshot must include: completenessStatus, machine, cylinders, liveScore,
//   watchScore, liveCount (from calcSparkScores), plus watchScore > 0 for GE/EG.
// stage is the weekly technical stage string ('S1'–'S4'); null means not assessed.
export function classifyCompany(snapshot, { stage = null } = {}) {
  if (!snapshot || snapshot.completenessStatus !== 'Valid') {
    return {
      classification: CLASSIFICATION.UNCLASSIFIED,
      signal: GIS_SIGNAL.ASSESSMENT_PENDING,
      fundamentalEligible: false,
      winnerPortfolioEligible: false,
      reason: 'INVALID_SNAPSHOT',
      ruleVersion: GIS_VERSION,
    }
  }

  const { machine, cylinders } = snapshot

  // Missing MACHINE or Cylinders is treated as unknown, not 0
  if (!Number.isFinite(machine) || !Number.isFinite(cylinders)) {
    return {
      classification: CLASSIFICATION.UNCLASSIFIED,
      signal: GIS_SIGNAL.ASSESSMENT_PENDING,
      fundamentalEligible: false,
      winnerPortfolioEligible: false,
      reason: 'MISSING_FUNDAMENTAL_SCORE',
      ruleVersion: GIS_VERSION,
    }
  }

  const { signal } = calcGisSignal(snapshot)

  let classification = CLASSIFICATION.UNCLASSIFIED
  let reason = 'UNCLASSIFIED'
  let fundamentalEligible = false

  const meetsThreshold = machine >= MACHINE_THRESHOLD && cylinders >= CYLINDERS_THRESHOLD

  if (signal === GIS_SIGNAL.POTENTIAL_GROWTH_INFLECTION) {
    if (meetsThreshold) {
      classification = CLASSIFICATION.ACCELERATOR
      reason = 'VALID_ACCELERATOR'
    } else {
      classification = CLASSIFICATION.TURNAROUND
      reason = 'VALID_TURNAROUND'
    }
    fundamentalEligible = true
  } else if (signal === GIS_SIGNAL.GROWTH_EXECUTION || signal === GIS_SIGNAL.ESTABLISHED_GROWTH) {
    if (meetsThreshold) {
      classification = CLASSIFICATION.COMPOUNDER
      reason = 'VALID_COMPOUNDER'
      fundamentalEligible = true
    } else {
      reason = 'BELOW_ELIGIBILITY_THRESHOLD'
    }
  } else if (signal === GIS_SIGNAL.EMERGING_OPPORTUNITY) {
    reason = 'EMERGING_OPPORTUNITY'
  } else {
    reason = 'INSUFFICIENT_MOMENTUM'
  }

  return {
    classification,
    signal,
    fundamentalEligible,
    winnerPortfolioEligible: fundamentalEligible && stage === STAGE_2,
    reason,
    ruleVersion: GIS_VERSION,
  }
}
