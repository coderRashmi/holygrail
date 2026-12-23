import {
  GIS_VERSION, GIS_SIGNAL, CLASSIFICATION,
  MACHINE_THRESHOLD, CYLINDERS_THRESHOLD,
  LIVE_COUNT_MIN_PGI, LIVE_COUNT_MIN_COMPOUNDER, STAGE_2,
} from './gis-rules.mjs'

// Derives the categorical GIS signal from an intelligenceSnapshot.
// Expects snapshot.weightedLiveScore, snapshot.weightedWatchScore, snapshot.liveCount
// (the canonical field names emitted by intelligenceSnapshot()).
// Returns ASSESSMENT_PENDING for missing or non-finite score fields.
export function calcGisSignal(snapshot) {
  const { weightedLiveScore, weightedWatchScore, liveCount } = snapshot ?? {}
  if (
    !Number.isFinite(weightedLiveScore) ||
    !Number.isFinite(weightedWatchScore) ||
    !Number.isInteger(liveCount) || liveCount < 0
  ) {
    return { signal: GIS_SIGNAL.ASSESSMENT_PENDING }
  }
  if (weightedWatchScore > weightedLiveScore) {
    return {
      signal: liveCount >= LIVE_COUNT_MIN_PGI
        ? GIS_SIGNAL.POTENTIAL_GROWTH_INFLECTION
        : GIS_SIGNAL.EMERGING_OPPORTUNITY,
    }
  }
  if (liveCount >= LIVE_COUNT_MIN_COMPOUNDER) {
    return {
      signal: weightedWatchScore > 0
        ? GIS_SIGNAL.GROWTH_EXECUTION
        : GIS_SIGNAL.ESTABLISHED_GROWTH,
    }
  }
  return { signal: GIS_SIGNAL.INSUFFICIENT_MOMENTUM }
}

// Classifies a company from an intelligenceSnapshot (Task 3.1) + technical stage.
// snapshot must come from intelligenceSnapshot() — fields weightedLiveScore,
//   weightedWatchScore, liveCount, completenessStatus, machine, cylinders.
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

  const { machine, cylinders, weightedLiveScore, weightedWatchScore, liveCount } = snapshot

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

  // Explicit guard: reject undefined/NaN weighted scores to prevent silent misclassification
  if (
    !Number.isFinite(weightedLiveScore) ||
    !Number.isFinite(weightedWatchScore) ||
    !Number.isInteger(liveCount) || liveCount < 0
  ) {
    return {
      classification: CLASSIFICATION.UNCLASSIFIED,
      signal: GIS_SIGNAL.ASSESSMENT_PENDING,
      fundamentalEligible: false,
      winnerPortfolioEligible: false,
      reason: 'INVALID_SNAPSHOT',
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
