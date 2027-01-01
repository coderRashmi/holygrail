# Winner Portfolio monthly Pulse trial

Run `npm run pulse` from the repository root at the beginning of each month, after the prior month's prices have settled. This is a local read-only forward test. It never updates D1, IPR, dashboard dots or orders.

## Setup once

Use Node 24 and desktop Chrome. Install the optional browser driver locally with `npm install --no-save --package-lock=false playwright-core`. For Edge set PULSE_BROWSER to msedge. Sign in to the staging site when prompted in the dedicated browser window. Authentication can expire. Keep the private profile and reports in ~/.dhanvantari-pulse outside Git. PULSE_HOME overrides this location.

The staging app supplies its unfiltered buildGrowthPortfolio() roster and chartSymbol mappings at run time. Check stage freshness before running. A snapshot reflects the roster at collection time. No historical membership is inferred. Yahoo Finance receives public exchange symbols individually for daily INR close history, including ^NSEI. No position sizes, ratings or credentials are sent to the quote service. This feed may rate limit or differ from TradingView. Verify mappings, corporate actions and final session dates before using results.

## Reading the trial

For exact classifications, supply confirmed monthly chart letters before running in ~/.dhanvantari-pulse/letters.json, for example `{"2026-12":{"NSE:EXAMPLE":"X"}}`. An absent letter uses the repo's RSI 55 group proxy with 15–61 consecutive closes. Estimates cannot establish what Shaktimaan printed. Analyse verified rows separately. No MSTC override.

Use the previous closed calendar month in India. Compare stock and Nifty price returns for matching sessions at 1 and 12 months. Green requires strictly positive 12-month excess. Exact ties at one month count as matching. Negative spread means underperformance in percentage points.

| Annual RS | Reading | One month vs Nifty | Baseline | Revised |
|---|---|---|---|---|
| Green | ABC | Any | Add | Add |
| Other | ABC | Any | Hold | Hold |
| Green | XYZ | Match or beat | Hold | Hold |
| Green | XYZ | Lag | Hold | Exit review |
| Other | XYZ | Any | Exit review | Exit review |

YYYY-MM.json freezes the first complete assessment. Missing readings produce a partial file and exit code 2. Retry the same command to fill gaps. Complete snapshots are reused. For a corrected replay use a separate directory. A failed benchmark or roster load stops the run.

YYYY-MM-outcomes.json shows cumulative stock and Nifty percentage returns and spread since each changed observation over the prior three months, even if the stock left the portfolio. Compare negative returns avoided and positive rebounds missed. These are close-to-close observations without fees, taxes, execution delays or replacement trades. Repeated ticker observations overlap. A short trial cannot establish strategy profitability.

## Offline replay

Set PULSE_DATA to a directory of point-in-time inputs. Use `npm run pulse -- 2026-12` in chronological order. Default output is ~/.dhanvantari-replay. Each YYYY-MM.json is an array like `[{"ticker":"EXAMPLE","symbol":"NSE:EXAMPLE"}]`. Include letters.json and one file per encoded quote symbol such as EXAMPLE.NS.json and %5ENSEI.json. Each is keyed by month, for example `{"2026-12":{"date":"2026-12-31","close":123.45}}`. Include the previous month and year-ago month, plus RSI history if needed. Use consistently split-adjusted prices. See scripts/pulse-trial.test.mjs for a complete offline example.

## Staging publication after chart review

The local runner stays read-only. For independently reviewed monthly charts, use `node scripts/pulse-publish-sql.mjs reviewed.json` to generate insert-only SQL for the staging D1 console. Keep inputs and SQL outside Git. The reader serves the published month within the authenticated staging page. The legacy red Exit label means exit review in this trial.

Example input format with illustrative data

    {"month":"2026-12","benchmark":-2,"observations":[{"ticker":"EXAMPLE","letter":"X","green":true,"returnPct":-3}]}

Supply the actual Nifty monthly percentage and the stock return for green XYZ. Use confirmed letters only. Leave unavailable readings out. Review row counts and the month before execution. A repeated insert leaves the previous month record intact. Confirm by reading back the saved document and comparing the unfiltered dashboard totals.
