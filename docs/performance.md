# Performance

Measured on a Linux machine with 4 cores that also ran the load test, so use these to compare, not as promises.

## Seeding

**10,000 employees with their salary history take 0.3 to 0.4 seconds.** Developers run this often, so it matters. All rows go to
PostgreSQL in one statement, with one array per column, instead of 10,000 separate statements.

## Queries

| Query | Before indexes | With indexes |
|---|---|---|
| First page of the list, by name | 8 ms | 0.15 ms |
| Counting the results of a search | 7 ms | 0.4 ms |
| Average and median for one country | | 0.7 ms |
| First page, by highest salary | 9 ms | 9 ms |

Sorting by salary compares countries through their exchange rate, so it still reads everybody. If that became slow, I would store
the value in USD with each employee and index it.

## Many users

50 requests at a time against 3 API containers, always through the website:

| Request | Per second | Half are faster than | 95% are faster than |
|---|---|---|---|
| Figures per country, cached | 1,061 | 46 ms | 67 ms |
| Employee list | 421 | 114 ms | 213 ms |
| Mix of six different requests | 383 | 96 ms | 382 ms |

No request failed. When one of the three API containers was stopped under the same load, 6 of about 5,800 requests failed, and the
other two containers handled the rest.

## What would become slow first

1. **Connections to PostgreSQL.** Each API container and worker uses up to 10. PgBouncer in front would let many more share them.
2. **Reading from one database.** Insights can come from a read replica, because they may be a second behind.
3. **Figures over millions of people.** The worker could keep summary tables up to date instead.
