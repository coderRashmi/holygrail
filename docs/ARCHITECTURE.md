# Think Tank India architecture

This refactor preserves the existing Site runtime and data model while organizing source by responsibility. The original code snapshot remains on main; the refactor is a distinct branch.

## Source map

| Concern | Entry point or directory |
| --- | --- |
| MACHINE definitions and weights | src/domain/assessment/rule-catalog.mjs |
| MACHINE, Four Cylinders, business total, debt rules | src/domain/assessment/scoring.mjs |
| Complete assessment validation | src/domain/assessment/schema.js |
| Field-level MACHINE revision | src/domain/assessment/machine-revision.mjs; src/server/services/machine-revision.js |
| Spark Plugs | src/domain/spark; src/server/services/spark-*.js |
| Business ranking | src/domain/business; src/domain/portfolio |
| Winner ranking and locked picks | src/domain/portfolio/winner-engine.mjs |
| Technical assessment | src/domain/technical; src/server/storage/weekly.js |
| Company detail | src/ui/company |
| Portfolio and sector views | src/ui/portfolio |
| Spark visuals | src/ui/spark |
| Visual styles and HTML | src/ui/styles; src/ui/index.html |
| HTTP / MCP adapters | src/server/http/router.js; src/server/mcp |
| Independent write operations | src/server/services |
| R2 and identity boundaries | src/server/storage; src/server/identity.js |
| Static source reference data | src/domain/reference; research/ |
| Build orchestration | src/build/manifest.mjs; src/build/compose.mjs |
| Regression/unit tests | scripts/ |

## Flow

HTTP/MCP transport → service → validated domain rule → storage. Read models feed the UI. Pure ESM scoring, monthly signals, ranking, winner selection and MACHINE revision functions can run without a browser or storage. The remaining legacy JavaScript fragments are composed in explicit order into the current one-Worker/one-inline-script deployment boundary. This deliberately avoids changing the hosting contract, introducing a new framework, or migrating the database in the same refactor. The manifest is the compatibility boundary; gradually replace fragment dependencies with native imports when changing those modules. No new package dependency is needed.

## Granular assessment changes

The MCP interface adds `get_machine_dimension` and `update_machine_dimension`. Read by stored NSE ticker and dimension M/A/C/H/I/N/E. The read returns the single row, period, prior assessment date, source map, score. Submit only these version fields, the previous row (`before`), new rating (0–5), evidence comment (three/four meaningful points separated by |), source IDs, and optional new sources. Existing source links cannot be overwritten. Only the selected dimension and optional appended sources change; no ranking selection rewrite. The existing score is calculated from the unchanged weights. This is distinct from Spark Plugs A1/A2/A3.

Only complete TTI-V1 reports are supported for this write, not older reference or partial assessments. The persisted record and all matching aliases are read first, previous revision archived, and conditional ETag writes checked. This is not a multi-object transaction: a storage interruption during sequential alias writes can still require reconciliation from the archive. Do not use it on live data until the owner approves deployment and staging smoke tests with representative records pass.

Non-bank full-save validation now lists debtReview in its permitted template; it was previously required but rejected as an unknown property. No scoring weight or existing report value is changed.

## Runtime and data

The managed hosting configuration remains intact. The source contains tracked reference fixtures and research rules, not a backup of the private runtime R2 bucket. Preserve the original Site and do not deploy this branch automatically. A separate authorized data export/backup and staging validation are needed before migrating production hosting.

## Independent Cloudflare D1 staging

The external target has its own entrypoint and an isolated D1 adapter; existing managed-Site R2 behavior remains available. See [Cloudflare staging](CLOUDFLARE-STAGING.md) for the private deployment process, quotas, authentication boundary and migration gates. The D1 table preserves the existing JSON documents; normalized SQL projections are a later optional change.

## Staging baseline and change scope

The current accepted baseline is merge commit `062e65d896400732a2e21bbcafb76602c5600159` (Task 002B — Overall Application UI Refinement). Accepted by product manager and product owner 2026-12-23. Merged into `feature/winner-v2-preview` via PR #8. Changes: compact sticky header; collapsible search; six sector tiles in one row; sector display rename (Healthcare & Chemicals, Technology); navigation context preservation on company back-navigation; mobile single-row header with Trophy/Search/Info icons; mobile 3×2 sector grid. Files changed: `src/ui/index.html`, `src/ui/styles/dashboard.css`, `src/ui/bootstrap.js`, `src/ui/portfolio/rank-controller.js`, `src/ui/portfolio/state.js`, `src/domain/portfolio/sectors.js` (display labels only), `scripts/check.mjs`, `docs/ARCHITECTURE.md`. No scoring algorithms, server code, database schema, or infrastructure altered. Deferred non-blocking technical debt: mobile grid visual refinement, minor navigation context improvements, minor search-panel interaction improvements. Dhanvantari is a BI engine; consumer mobile polish explicitly deferred.

Task 002A accepted baseline: merge commit `0aea893f8ee9f3dd39328951dc179bf5e3452ee4` (Task 002A — Navigation Simplification). Accepted by product manager 2026-12-23. Merged into `feature/winner-v2-preview` via PR #7.

Task 001 accepted baseline: commit `0c02bade60cc1e6b2d670f012315951f93306a82` (tag `task-001-dhanvantari-branding`). Branding changes approved by product owner 2026-12-23. Deployed to staging at `https://freedombits-staging.dhanvantari.workers.dev`.

The prior verified Action baseline is commit `8135624d8e165e448d9372ef669f4c0753551bf6` (tag `staging-action-baseline-8135624`). All 53 Action reports passed the archived comparison. The selection contained 14 Winners. This code reference contains no private data and does not restore D1.

For routine edits use the smallest existing operation. Check the affected record and its dependent values. Run automated repository tests, build and validation before delivery. Keep manual full-universe comparisons for migrations, broad reassessments, cross-record changes or investigation of a failed check.

| Change | Operation | Verify |
| --- | --- | --- |
| One MACHINE row | get_machine_dimension then update_machine_dimension | Exact row, evidence IDs and recalculated MACHINE total |
| Spark evidence | Existing scoped Spark services in src/server/services | Target codes and dependent counts |
| Debt review | normalizeDebt | Debt row, review metadata and dependent cylinder score |
| Weekly technical data | Weekly storage service | Target symbols and dated readings |
| Presentation only | UI module | Affected view and controls, no assessment writes |

For Action, echo the returned weekly snapshot as beforeWeekly along with period, priorDate and before. An identical revision without new sources returns changed=false and writes nothing. A changed row or weekly snapshot requires a fresh read. After an ambiguous failure read the target before retrying. Preserve separate alias evidence. Storage still archives and conditionally replaces JSON objects and verifies their bytes. Multiple alias writes are not a single transaction.

The staging Action page uses one request to load a row and three to save (selection check, update, row readback), compared with two and six at baseline. Initial selection loading is separate. Supporting research is opt-in. The archive comparison runs only on explicit request. These counts measure browser requests, excluding D1 operations and latency. Run `node compose.mjs` then `node scripts/machine-update.test.mjs` for the isolated contract test. Never send a full report for a field edit. Add a validated domain command and preservation tests first when no scoped operation exists.


## Task 001 branding baseline

Task 001 branding changes — lotus logo, Dhanvantari typography and MCP tool description — were approved by the Product Owner on 2026-12-23 and merged into `feature/winner-v2-preview`. The accepted branding baseline is commit `0c02bade60cc1e6b2d670f012315951f93306a82` (tag `task-001-dhanvantari-branding`). The branding work is included in the Task 003 integration history; this note preserves its acceptance record alongside the later Task 002B and Task 003 baselines.
