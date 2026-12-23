export const GIS_VERSION = 'v1'

export const GIS_SIGNAL = Object.freeze({
  POTENTIAL_GROWTH_INFLECTION: 'Potential Growth Inflection',
  EMERGING_OPPORTUNITY: 'Emerging Opportunity',
  GROWTH_EXECUTION: 'Growth Execution',
  ESTABLISHED_GROWTH: 'Established Growth',
  INSUFFICIENT_MOMENTUM: 'Insufficient Momentum',
  ASSESSMENT_PENDING: 'Assessment Pending',
})

export const CLASSIFICATION = Object.freeze({
  ACCELERATOR: 'Accelerator',
  COMPOUNDER: 'Compounder',
  TURNAROUND: 'Turnaround',
  UNCLASSIFIED: 'Unclassified',
})

export const MACHINE_THRESHOLD = 6
export const CYLINDERS_THRESHOLD = 6

// liveCount must be strictly greater than 3 (i.e. >= 4) for PGI and Turnaround
export const LIVE_COUNT_MIN_PGI = 4
// liveCount must be >= 3 for Compounder
export const LIVE_COUNT_MIN_COMPOUNDER = 3

export const STAGE_2 = 'S2'
