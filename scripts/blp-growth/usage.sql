-- Saved reports only. An unsaved result or an unsubmitted query is not observable here.
-- UTC boundaries. Align with the analytics property timezone before comparing by day.
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout='10s';
SET LOCAL timezone='UTC';
WITH sample AS (
  SELECT r.user_id, r.created_at::date AS report_day,
         l.entry_type='betlegend_pro_inquiry_free' AS free
  FROM betlegend_pro_reports r
  LEFT JOIN tmr_coin_ledger l ON l.id=r.ledger_entry_id AND l.user_id=r.user_id
  WHERE r.created_at >= '2026-11-16' AND r.created_at < '2026-12-14'
), members AS (
  SELECT user_id, count(*) AS reports, count(*) FILTER (WHERE free) AS free_reports,
         count(DISTINCT report_day) AS days_active
  FROM sample GROUP BY user_id
)
SELECT count(*) AS reporting_members, sum(reports) AS saved_reports,
       sum(free_reports) AS free_reports, count(*) FILTER (WHERE free_reports>0) AS free_members,
       count(*) FILTER (WHERE days_active>1) AS multi_day_members
FROM members;
ROLLBACK;
