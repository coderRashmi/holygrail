// ips-engine.mjs — IPS calculation and IPR ranking per PM specification 8001559984 / 8002136763
// IPS = weightedLiveScore + weightedWatchScore + weightedAdverseScore (adverseScore already negative)
// Theoretical range: -30..30. Missing/nonfinite inputs fail closed (return null).
// IPR: sequential 1..n within a bucket; ties: canonical ticker ascending; missing last.

export const IPS_VERSION = 'v1'

export function calcIPS(snapshot) {
  if (!snapshot) return null
  const { weightedLiveScore, weightedWatchScore, weightedAdverseScore } = snapshot
  if (!Number.isFinite(weightedLiveScore) || !Number.isFinite(weightedWatchScore) || !Number.isFinite(weightedAdverseScore)) return null
  return weightedLiveScore + weightedWatchScore + weightedAdverseScore
}

export function rankByIPS(companies) {
  // companies: array of objects with { ticker, ips, ... }
  // ips: number or null. null/nonfinite → ranked last with ipr: null
  // Returns new sorted array; does NOT mutate input.
  const valid = companies.filter(c => c.ips !== null && Number.isFinite(c.ips))
  const missing = companies.filter(c => c.ips === null || !Number.isFinite(c.ips))
  valid.sort((a, b) => b.ips - a.ips || (a.ticker < b.ticker ? -1 : a.ticker > b.ticker ? 1 : 0))
  missing.sort((a, b) => a.ticker < b.ticker ? -1 : a.ticker > b.ticker ? 1 : 0)
  return [
    ...valid.map((c, i) => ({ ...c, ipr: i + 1 })),
    ...missing.map(c => ({ ...c, ipr: null }))
  ]
}
