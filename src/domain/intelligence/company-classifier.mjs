// company-classifier.mjs — revised two-bucket classification per PM master spec 8002136763 / 8002314932
// Supersedes GIS-based three-tier classification.
// GIS signals are retained in intelligence snapshot as descriptive data only.
//
// bucket: 'Growth' | 'TurnaroundCandidate' | 'Excluded'
// Growth: valid MACHINE >= 6 AND Four Cylinders >= 6
// TurnaroundCandidate: either score < 6 (improving catalyst momentum is a pending PO decision)
// Excluded: missing/invalid required scores
// winnerPortfolioEligible: Growth AND stage === 'S2' (Stage 2 mandatory for portfolio membership)
// TurnaroundCandidate is NEVER winnerPortfolioEligible until PO confirms the catalyst trend predicate.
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
  // Prefer raw arrays (full assessment). Fall back to pre-computed totals in score[] (summary rows
  // from rankings.js summaryV1 — score[1]=machineTotal, score[0]=cylinderScore).
  const machine = Array.isArray(v.machine) && v.machine.length === 7
    ? machineTotal(v.machine, pilotWeights)
    : (Array.isArray(v.score) && Number.isFinite(v.score[1]) ? v.score[1] : NaN)
  const cylinders = Array.isArray(v.cylinders) && v.cylinders.length >= 1
    ? cylinderScore(v.cylinders)
    : (Array.isArray(v.score) && Number.isFinite(v.score[0]) ? v.score[0] : NaN)
  const stage = options.stage !== undefined ? options.stage : (v.weekly && v.weekly.stage) || null
  const rows = sparkRowsFromRecord(v)
  const snap = intelligenceSnapshot({ ticker, machine, cylinders }, rows)
  const ips = calcIPS(snap)

  if (snap.completenessStatus !== 'Valid' || !Number.isFinite(ips)) {
    const reason = snap.completenessStatus !== 'Valid' ? 'INCOMPLETE_SPARK_DATA' : 'INVALID_IPS'
    return {
      bucket: 'Excluded', winnerPortfolioEligible: false, ips,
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
  // Either score < 6: Turnaround candidate (improving catalyst momentum — pending PO decision)
  // Always excluded from ranked membership until PO confirms the predicate.
  return {
    bucket: 'TurnaroundCandidate', winnerPortfolioEligible: false, ips,
    reason: 'TURNAROUND_CANDIDATE_PENDING', snapshot: snap, ruleVersion: CLASSIFIER_VERSION, criticalRisk: Boolean(v.criticalRisk)
  }
}
