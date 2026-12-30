# Business engine · FIRE gears

This module owns FIRE only. Keep the portfolio roster, IPS/IPR, MACHINE, Four Cylinders, growth triggers and Pulse independent. Never commit D1 extracts, company data or credentials. The public code uses synthetic tests. Work in a private folder outside the checkout for all run files.

## Every quarter

1. Record the unfiltered Winner Portfolio ticker list in winners.json as a unique JSON array. Use GVTD for GVT&D. Export the previous quarter with the D1 console or Wrangler, substituting the previous period below. Check the DB name and account first.

```sh
wrangler d1 execute freedombits-staging --remote --json --command "SELECT inputs FROM fire_snapshots WHERE model='FIRE-GEAR-1' AND period_end='2026-09-30' ORDER BY ticker" > "$RUN/prior.json"
node scripts/fire-quarter.mjs --prepare "$RUN/prior.json" "$RUN/winners.json" 2026-12-31 "$RUN/input.json"
```

2. Prepare a new quarter only after disclosures. Set reviewed to the actual review date. For every row recheck the source and basis. Remove needsReview only after review. The template retains the annual base and clears unit comparisons, reviews and overrides. Add newcomers. Use Screener or issuer/exchange disclosures and include HTTPS url and sources. No broker estimates. Retain comparable signed figures in ₹ crore. Keep missing values null. Record assumptions under caveat. Use comment to explain a transition from verified events. No change is a valid outcome.

3. Annual rows are oldest first, ending at fy. Supply at least five consecutive March years. For industrial or service use [sales, operating EBITDA, depreciation, effective tax percent, fixed assets, CWIP, cash cycle days, inventory, trade receivables, trade payables]. For bank use [PAT, share capital, reserves]. For matched rolling data set windowEnd to period, fy to the calendar end year and use comparable trailing 12-month flows and same-quarter closing balances in each year. Never mix quarterly flows and annual balances. A switch of window type resets the comparison. With annual-only inputs the core scores can remain unchanged until fresh statements. Quarterly unit observations alone do not move the score.

4. Choose lag before computing. Standard lag is 1 year. Use 0–5 years only with evidence and lagNote for exceptions. Provide at least 4 + lag annual rows. Use commissioned cohorts when documented. Longer lags require more opening years. Unit diagnostics use unit, prev and now [units, sales, EBITDA] on a matched scope, optional window (e.g. H1), note and sources. Bank metrics are two same-quarter rows [PAT, gross NPA %, net NPA %, EPS]. Do not infer physical units from capacity.

5. Industrial milestones in order are existing profitability, schedule, capitalisation, throughput and profit. The optional milestones array uses one entry per test, either null or { "pass": true, "note": "Measured observation", "source": "https://example.org/" }. Five documented tests score one per pass with a minimum of one. Incomplete evidence uses the labelled three-year trend. For reverse use the same evidence schema and the six labels in fire-gears.mjs in order. True means adverse condition established, including maturity and attribution. Include postRampQuarters, an integer ≥4, dates, capital hurdle, project scope and sources. Never infer destruction from a decline, temporary ramp, capital release or an unstable denominator. No reverse if any check is absent.

6. Check the roster and review the dry run, especially N, R, basis changes and capex timing. Use a fresh filename. Apply the single INSERT once after checking no existing snapshot for this period and model. The existing primary key protects exact duplicate rows. Do not overwrite an old period or change its basis to bypass a conflict.

```sh
node scripts/fire-gears.test.mjs
node scripts/fire-quarter.mjs "$RUN/input.json"
node scripts/fire-quarter.mjs "$RUN/input.json" "$RUN/new.sql" > "$RUN/expected.json"
wrangler d1 execute freedombits-staging --remote --command "SELECT count(*) FROM fire_snapshots WHERE model='FIRE-GEAR-1' AND period_end='2026-12-31'"
wrangler d1 execute freedombits-staging --remote --file "$RUN/new.sql"
```

7. Compare the authenticated /fire/coverage table with expected.json [ticker, gear, total, R, I, F]. Verify the winner count, order, icons and a company link. No Worker deployment for quarterly data. Only compare adjacent periods with matching model, basis, lens, F method, window and lag. Preserve history. Correct a bad import by restoring only the reviewed batch from a backup with owner approval.

## Score contract

R measures latest annual profit over average capital. I uses three-year profit change over lagged capital change, requiring positive opening capital and more than 5% growth. Both earn 1–5 with 10/15/20/30% breakpoints, provisional for banks. F rewards years with profit up and stable or higher returns. One, two or three successes earn 3, 4 or 5. Zero earns 2 or 1 if both fell. Unit economics is diagnostic. G1 3–5, G2 6–8, G3 9–10, G4 11–12, G5 13–15. Minimum component 3 for G4 and 4 for G5. R overrides only a scored gear, N means incomplete. Version any formula changes in a new model with a separate historical reader. Never compare against the original 100-point results.
