# 50-transaction rendering verification

This verification branch starts from the proposed testing PR #12 (including its regression test). It does not change live.

## Expected
- Initial 50 rows, then +50 per click.
- Search searches the loaded date-range dataset, not just the first 50.
- Changing dates/search resets count to 50.
- Totals and Excel calculations are untouched.

## Limitation
The report loader still fetches historical database rows in batches of 500. This UI change does not remove initial network lag. Full performance work must use server-filtered queries and validate historical credit collections.
