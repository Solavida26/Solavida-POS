-- Review-only index proposal. Run on isolated TESTING database first.
-- Each CREATE INDEX CONCURRENTLY must run outside a transaction.
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_business_date_id ON public.orders (business_date DESC, id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_order_items_order_id ON public.order_items (order_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_payments_order_id ON public.payments (order_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_credit_collections_business_date_id ON public.credit_collections (business_date DESC, id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_credit_charges_account ON public.credit_charges (credit_account_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_credit_collections_account ON public.credit_collections (credit_account_id);
-- No table changes or data mutations. Compare EXPLAIN ANALYZE before/after.
