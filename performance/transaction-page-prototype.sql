-- Read-only prototype for combined transaction list; no schema changes.
-- Bind dates, search text and offset through the application in the final version.
-- Uses existing business_date; live baseline had zero null dates on both tables.
-- Collection display numbering is assigned across the selected range before search.
WITH settings AS (
 SELECT DATE '2026-12-01' AS date_from, DATE '2026-12-05' AS date_to, ''::text AS search_text, 0::int AS page_offset
), collection_rows AS (
 SELECT c.*, 'COL-' || lpad(row_number() OVER (ORDER BY c.collected_at,c.id)::text,4,'0') AS display_no,
 count(*) FILTER (WHERE c.cancelled_at IS NULL) OVER (PARTITION BY c.payment_method,lower(trim(c.reference_number))) AS repeats
 FROM public.credit_collections c,settings s WHERE c.business_date BETWEEN s.date_from AND s.date_to
), entries AS (
 SELECT 'order' AS kind,o.id,o.business_date AS date,o.order_no AS serial,
 regexp_replace(o.order_no,'^SV-[0-9]{8}-([0-9]+)$','SV-\1','i') AS display_no,
 CASE WHEN o.channel::text='walk_in' THEN 'Walk-In' ELSE coalesce(c.full_name,'Customer') END AS customer_name,
 coalesce(o.actual_amount,0) AS amount, o.status::text AS status,
 coalesce(p.refs,'') AS refs
 FROM public.orders o CROSS JOIN settings s LEFT JOIN public.customers c ON c.id=o.customer_id
 LEFT JOIN LATERAL (SELECT string_agg(p.reference_number,', ' ORDER BY p.id) AS refs FROM public.payments p WHERE p.order_id=o.id) p ON true
 WHERE o.business_date BETWEEN s.date_from AND s.date_to
 UNION ALL
 SELECT 'collection',c.id,c.business_date,'COL-'||c.id::text,c.display_no,coalesce(u.full_name,'Customer'),coalesce(c.amount,0),
 CASE WHEN c.cancelled_at IS NOT NULL THEN 'Cancelled' WHEN nullif(trim(c.reference_number),'') IS NOT NULL AND c.repeats>1 THEN 'Repeated Reference — Review' ELSE 'Collected' END,coalesce(c.reference_number,'')
 FROM collection_rows c LEFT JOIN public.credit_accounts a ON a.id=c.credit_account_id LEFT JOIN public.customers u ON u.id=a.customer_id
), matches AS (
 SELECT e.* FROM entries e,settings s WHERE strpos(lower(concat_ws(' ',serial,display_no,customer_name,refs,status,kind,amount::text)),lower(trim(s.search_text)))>0
 OR trim(s.search_text)=''
), page AS (
 SELECT * FROM matches ORDER BY date DESC,serial,id LIMIT 50 OFFSET (SELECT page_offset FROM settings)
)
SELECT (SELECT count(*) FROM matches) AS total_matching, (SELECT count(*) FROM entries) AS total_in_range,
 coalesce((SELECT jsonb_agg(to_jsonb(page) ORDER BY date DESC,serial,id) FROM page),'[]'::jsonb) AS records;
