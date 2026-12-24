export const RULE_VERSION = 'v1'

const HIGH_IMPACT = new Set(['M2','A3','C1','C2','C3','N1','N2','N3','E1'])

export const PLUG_CODES = ['M1','M2','M3','A1','A2','A3','C1','C2','C3','H1','H2','H3','I1','I2','I3','N1','N2','N3','E1','E2','E3']

// (9 × 2) + (12 × 1) = 30
export const BASE_WEIGHT_SUM = 30

export function plugWeight(code) {
  return HIGH_IMPACT.has(code) ? 2 : 1
}
