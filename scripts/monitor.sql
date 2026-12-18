-- Read-only overview of the hosted database. It never shows password hashes.
-- Run: psql $env:DATABASE_URL -f scripts/monitor.sql

\echo '== Totals'
SELECT
    (SELECT COUNT(*) FROM users) AS users,
    (SELECT COUNT(*) FROM vocabulary) AS words,
    (SELECT COUNT(*) FROM article_attempts) AS answers,
    (SELECT COUNT(*) FROM practice_rounds) AS rounds,
    pg_size_pretty(pg_database_size(current_database())) AS database_size;

\echo '== Users who signed up per day (last 14 days)'
SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS new_users
FROM users
WHERE substr(created_at, 1, 10) >= to_char(now() - interval '14 days', 'YYYY-MM-DD')
GROUP BY day
ORDER BY day DESC;

\echo '== Activity per day (last 14 days, UTC)'
SELECT
    substr(created_at, 1, 10) AS day,
    COUNT(DISTINCT user_id) AS active_users,
    COUNT(*) AS answers,
    ROUND(100.0 * SUM(is_correct) / COUNT(*)) AS percent_correct
FROM article_attempts
WHERE substr(created_at, 1, 10) >= to_char(now() - interval '14 days', 'YYYY-MM-DD')
GROUP BY day
ORDER BY day DESC;

\echo '== Most missed words (at least 10 answers)'
SELECT v.german, v.article, COUNT(*) AS answers,
       ROUND(100.0 * SUM(a.is_correct) / COUNT(*)) AS percent_correct
FROM article_attempts AS a
JOIN vocabulary AS v ON v.id = a.word_id
GROUP BY v.german, v.article
HAVING COUNT(*) >= 10
ORDER BY percent_correct ASC, answers DESC
LIMIT 10;