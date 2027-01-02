# Monthly core review

Open Winner Portfolio during 1–7 IST. Choose **Set prior holdings**, select the highest completed tranche for each existing position and finish setup. A checked box records a completed purchase. No broker orders are submitted. Confirm your execution price manually before adding. Unchecking the latest box corrects a mistake. Use Closed only after an actual full exit.

The rightmost block follows T4 with the current action and the last three completed months. Historical navigation does not change the current decision. The review uses calendar days 1–7 in India. After day seven, new purchases are blocked. Exit always takes precedence. Unknown readings stay blank. Previous holdings can be initialized once per ticker. The four cumulative levels are 2%, 3.5%, 4.5% and 5%.

Click **Run YYYY-MM · missing only** after month-end. Alternatively, with Node 24, Chrome and playwright-core installed locally, run npm run pulse. Sign in as the staging owner if prompted. Both paths use the same server endpoint. A rerun only fills gaps. The old offline trial cannot publish. There is no scheduled purchase or unattended job.

Dhanvantari 1.0 uses monthly RSI(14), its 14-reading average, PSAR and VSTOP, 12-month relative strength vs Nifty and the approved one-month underperformance rule. Daily INR bars (up to ten years from Yahoo Finance) are aggregated in IST. When NSE bars fail, try the corresponding BSE symbol with a matching issuer name. Never splice two exchanges. Check chart history and exchange mapping if a row is missing or near a threshold. Provider adjustments can differ from TradingView. Explicitly mapped BSE listings use BSE directly. Unlisted NSE has no proxy.

The existing private D1 storage_objects table stores pulse/owner/{monYYYY}.json and core-tranches/owner/v1.json. The latter contains counts, execution months and an append-only event history. Writes require owner authorization, same origin and conditional revisions. Existing December readings keep their original status. New readings include source, venue, date, letter, RS and inputs to the decision. If feeds fail, retry later. No holdings are inferred or committed to Git.
