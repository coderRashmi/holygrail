# Dhanvantari VALUE · VALUE-EQ-1

This read-only screen is independent of IPR, FIRE, Stage, Spark Plugs and Pulse. The Worker serves /value/summary and /value/TICKER behind existing authorization. Open any badge to inspect the assumptions.

## Updating the snapshot

1. Work outside the checkout. Use the complete current Winner Portfolio roster with canonical uppercase tickers, including GVTD. Capture the same closing date across companies. Use Screener quarterly results, balance sheet and annual accounts. Reconcile corporate actions and filings before use.
2. Prepare JSON with asOf and period in YYYY-MM-DD (price date and Indian fiscal quarter end) and records array. Each record has ticker, name, source (Screener company URL), price, book (BVPS), roe (percentage points), ttm (trailing EPS), eps and sales (last four audited fiscal years ascending, nullable missing EPS), payout (last three annual dividend payout percentages). Use ₹ for per-share data and ₹ crore for statement totals. Use consolidated where possible and identify standalone by the URL. For a missing trailing quarter use a verified bridge [annual EPS, previous H1 EPS, current H1 EPS] and filing URL. Cross-check the result with the reported financials.
3. Include fcf and profit for the last three fiscal years for operating companies. Banks use book equity and ROE. Exchanges and TVS use dividend payout to reduce distortion from settlement flows and captive lending. For a new bank or exchange, update and test the sector mapping before release.
4. Apply migrations/0005_value_snapshots.sql once. Run node scripts/value-quarter.mjs /private/batch.json > /private/value.sql. Compare ticker coverage with the current roster before executing the single atomic INSERT in the intended D1 database. The latest as_of for the model is served as one batch. Never commit private data or SQL exports. Dates are immutable. Refresh prices monthly and financial inputs after results. No background schedule is installed.
5. Check summary count, endpoints, first and last IPR, FIRE links, Spark history and a bank page. Run npm test and npm run build:staging.

## Interpretation

Discount ten years of per-share cash at 12% with 5% terminal growth and 15% mature ROE. Vary the EPS growth rate (bank ROE) to match the observed price by bisection. Compare with the explicit historical benchmark on the page. Classification uses the unrounded base minus implied rate in percentage points. VALUE requires at least +5, PREMIUM at most −5, otherwise GARP. Never force a distribution. These thresholds and discount rates are screening assumptions, not calibrated estimates of company-specific capital costs.

Historical free cash conversion is an approximation to distributable cash. Aggregate nonpositive conversion assumes no interim payout and terminal recovery. High dependence on terminal cash, business transitions, missing history, changing leverage and one-off earnings require additional review. This model does not separately value financial subsidiaries. The five-year IRR assumes distributions and exit at residual model value, with no taxes or dealing costs. No analyst target prices are used.
