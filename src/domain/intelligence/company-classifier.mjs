// company-classifier.mjs — revised two-bucket classification per PM master spec 8002136763 / 8002314932
// Supersedes GIS-based three-tier classification.
// GIS signals are retained in intelligence snapshot as descriptive data only.
//
// bucket: 'Growth' | 'TurnaroundCandidate' | 'Excluded'
// Growth: valid MACHINE >= 6 AND Four Cylinders >= 6
// TurnaroundCandidate: either score < 6 (improving catalyst momentum is a pending PO decision)
// Excluded: missing/invalid required scores
// Stage 2 and measured fundamentals determine membership. Buckets remain descriptive.
import { machineTotal, cylinderScore } from '../assessment/scoring.mjs'
import { pilotWeights } from '../assessment/rule-catalog.mjs'
import { sparkRowsFromRecord } from './spark-adapter.mjs'
import { intelligenceSnapshot } from './intelligence-engine.mjs'
import { calcIPS } from './ips-engine.mjs'

export const CLASSIFIER_VERSION = 'v1'

export function classifyFromRecord(v, options = {}) {
  if (!v || typeof v !== 'object') {
    return {
      bucket: 'Excluded', winnerPortfolioEligible: false, ips: null,
      reason: 'INVALID_RECORD', snapshot: null, ruleVersion: null, criticalRisk: false
    }
  }
  const ticker = (v.research && v.research.ticker) || v.ticker || null
  // Always called with the full raw assessment object from D1 (rankings.js calls this server-side).
  // If raw arrays are absent the caller passed a projection row — fail closed, not silently wrong.
  const machine = Array.isArray(v.machine) && v.machine.length === 7
    ? machineTotal(v.machine, pilotWeights)
    : NaN
  const cylinders = Array.isArray(v.cylinders) && v.cylinders.length >= 1
    ? cylinderScore(v.cylinders)
    : NaN
  const stage = options.stage !== undefined ? options.stage : (v.weekly && v.weekly.stage) || null
  const rows = sparkRowsFromRecord(v)
  const snap = intelligenceSnapshot({ ticker, machine, cylinders }, rows)
  const ips = calcIPS(snap)

  if (snap.completenessStatus !== 'Valid' || !Number.isFinite(ips)) {
    const reason = snap.completenessStatus !== 'Valid' ? 'INCOMPLETE_SPARK_DATA' : 'INVALID_IPS'
    return {
      bucket: 'Excluded', winnerPortfolioEligible: stage === 'S2' && Number.isFinite(machine) && Number.isFinite(cylinders), ips,
      reason, snapshot: snap, ruleVersion: CLASSIFIER_VERSION, criticalRisk: Boolean(v.criticalRisk)
    }
  }

  if (!Number.isFinite(machine) || !Number.isFinite(cylinders)) {
    return {
      bucket: 'Excluded', winnerPortfolioEligible: false, ips,
      reason: 'MISSING_FUNDAMENTAL_SCORE', snapshot: snap, ruleVersion: CLASSIFIER_VERSION, criticalRisk: Boolean(v.criticalRisk)
    }
  }
  if (machine >= 6 && cylinders >= 6) {
    const winnerPortfolioEligible = stage === 'S2'
    return {
      bucket: 'Growth', winnerPortfolioEligible, ips,
      reason: 'GROWTH', snapshot: snap, ruleVersion: CLASSIFIER_VERSION, criticalRisk: Boolean(v.criticalRisk)
    }
  }
  // The descriptive bucket does not veto membership.
  return {
    bucket: 'TurnaroundCandidate', winnerPortfolioEligible: stage === 'S2', ips,
    reason: 'TURNAROUND_CANDIDATE', snapshot: snap, ruleVersion: CLASSIFIER_VERSION, criticalRisk: Boolean(v.criticalRisk)
  }
}
