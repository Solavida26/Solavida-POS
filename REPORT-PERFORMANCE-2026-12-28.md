# Solavida Reports performance optimization — 28 December 2026

## Release gate
Testing branch only. LIVE is not changed. Approval and separate LIVE validation are required before merging PR #12.

## Implemented
- Transaction list renders the first 50 rows and adds 50 on request, preserving search and correction entry points.
- Selected-period orders filtered at the Supabase query by business date (with null-date fallback).
- Order items filtered by selected order IDs instead of scanning all order items.
- Payments filtered by Philippine received-date boundaries; all payments tied to selected orders are additionally fetched for owner corrections.
- Historical referenced orders fetched by ID with a narrow projection for validating old payments and credit charges.
- Historical credit collections and charges remain available through the report cutoff so previous balances and oldest-first allocation are not lost.
- Audit-log history is not loaded up front. The Owner correction dialog reads only events linked to its selected transaction.
- No schema changes, financial writes, EOD changes or changes to approved Sales/Payments/Collectibles formulas.

## Verified production scale (read-only counts)
For 2026-12-01 through 2026-12-28:
- Orders: 3,213 historical, 987 in date range.
- Payments: 2,618 historical, 813 received in date range.
- Order items: 3,414 historical, now selected by relevant order IDs.
- Audit logs: 5,394 historical, now fetched per selected correction.
- Credit collections: 287 historical.
- Credit charges: 484 historical.

## Automated checks
GitHub Actions verification branch work/route-report-50-verification-20261228:
https://github.com/Solavida26/Solavida-POS/actions/runs/52255419144 — success.
Checks: 59 route DB integration checks, isolated 50-row pagination, synthetic financial parity across 1,200 unrelated historical orders, Sales Summary, EOD, desktop/mobile route UI, trip desk, sidebar and Sales & Collections browser workflows (including lazy audit history).

## Limits and follow-up
- Historical credit collections and charges are intentionally still retrieved for accurate historical balances; additional server-side aggregation would require separate parity review.
- The isolated data-volume test confirms fewer transferred historical rows. It is not a production user-session or network-latency benchmark.
- LIVE speed, Owner corrections, date filters, balance and export reconciliation should be acceptance-checked after controlled deployment. The LIVE app must never be used for synthetic test orders.
- Render preview sites are currently disabled. Do not assume PR #12 is a browser testing URL.
- Preserve rollback: current live main commit 7887eddf8fa9a208fa55e22838b1b5caad851b6a. Revert front-end files only if needed; do not change production financial data.
