// Explicit capability boundaries and deterministic compatibility-bundle order.
// New pure domain modules may be imported directly by unit tests.
export const logic = [
 'src/domain/legacy/signal-catalog.js',
 'src/shared/legacy-context.js',
 'src/domain/legacy/evidence.js',
 'src/domain/portfolio/sectors.js',
]
export const shared = [
 'src/ui/company/company-context.js',
 'src/domain/technical/chart-symbols.js',
 'src/domain/reference/pilot-reports.js',
 'src/domain/assessment/rule-catalog.mjs',
 'src/domain/assessment/scoring.mjs',
 'src/domain/assessment/machine-revision.mjs',
 'src/domain/portfolio/selection-engine.mjs',
 'src/domain/portfolio/winner-engine.mjs',
 'src/domain/portfolio/winner-v2.mjs',
 'src/domain/reference/pilot-model.js',
 'src/ui/company/detail-view.js',
 'src/domain/reference/technical-snapshots.js',
 'src/ui/company/technical-view.js',
 'src/domain/assessment/bank-meaning.js',
 'src/domain/business/rubric.js',
 'src/domain/reference/business-data.js',
 'src/domain/business/model.js',
 'src/ui/company/business-rank-view.js',
 'src/domain/assessment/schema.js',
 'src/domain/spark/momentum.js',
]
export const clientBeforeShared = ['src/ui/legacy/test-fixtures.js']
export const client = [
 'src/ui/spark/momentum-view.js',
 'src/ui/company/legacy-detail-view.js',
 'src/ui/company/detail-controller.js',
 'src/ui/portfolio/winner.js',
 'src/ui/portfolio/winner-preview.js',
 'src/ui/portfolio/monthly-view.js',
 'src/ui/portfolio/state.js',
 'src/domain/portfolio/ranking.js',
 'src/ui/portfolio/rank-controller.js',
 'src/ui/portfolio/company-link.js',
 'src/ui/portfolio/rank-data.js',
 'src/ui/portfolio/bucket-view.js',
 'src/ui/portfolio/rank-table.js',
 'src/ui/bootstrap.js',
]
export const serverEarly = [
 'src/server/storage/assessment-store.js',
 'src/server/services/quarterly.js',
]
export const server = [
 'src/server/services/history.js',
 'src/server/services/spark-completion.js',
 'src/server/services/spark-status.js',
 'src/server/services/spark-review.js',
 'src/server/storage/atomic-revision.js',
 'src/server/services/action-only.js',
 'src/server/storage/selection.js',
 'src/server/services/debt-review.js',
 'src/server/identity.js',
 'src/server/mcp/tool-catalog.js',
 'src/server/services/full-assessment.js',
 'src/server/services/research-review.js',
 'src/server/services/machine-revision.js',
 'src/server/mcp/dispatcher.js',
 'src/server/storage/rankings.js',
 'src/server/storage/preferences.js',
 'src/server/http/router.js',
 'src/server/storage/core-roster.js',
 'src/server/storage/weekly.js',
 'src/server/storage/business-rank.js',
 'src/server/services/exchange-corrections.js',
]
// Only these small native ESM modules need their import/export syntax adapted
// to maintain the original single-script HTML and Worker deployment contract.
export const inlineModules = new Set([
 'src/domain/assessment/rule-catalog.mjs',
 'src/domain/assessment/scoring.mjs',
 'src/domain/assessment/machine-revision.mjs',
 'src/domain/portfolio/selection-engine.mjs',
 'src/domain/portfolio/winner-engine.mjs',
 'src/domain/portfolio/winner-v2.mjs',
])
