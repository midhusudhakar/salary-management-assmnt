# Design decisions

1. **PostgreSQL, not SQLite.** Several API containers can share it. SQLite is one file on one machine.
2. **Salaries stay in the country's local currency.** Averages within a country then compare like with like.
3. **Delete hides an employee but keeps the record.** Payroll history usually has to be kept.
4. **Extra fields: email, department, employment type and hire date.** HR needs them to identify and group people.

## Trade-offs

**One container with everything.** One command starts the whole system, and tests are realistic. But it can't be copied to
serve more users, so for that we switch to external data stores.

**One image for development and production.** Nobody can deploy the wrong one, and we test exactly what we ship. The price is
a big image, about 1.9 GB: it also carries the development tools, and PostgreSQL and Redis even where external ones are used.

**Docker Compose before Kubernetes.** Many containers with shared data stores already show that the app can grow, and anyone can try
it with one command. The price is that everything runs on one machine and nothing grows by itself. Kubernetes can come later.

**A free tunnel instead of a cloud server.** `make deploy` needs no account and costs nothing. The price is that the link only works
while my machine is on, and that it can change. The same image can move to a server later.

**A small startup script instead of a process manager.** If one process stops, the container stops, and Docker
restarts it. Crashes stay visible, at the price of a short interruption in the single container.

**Redis for both the cache and the queue.** One thing to run instead of two. The price is that they share memory. In a large
installation I would give each its own Redis, because a full cache may forget things and a queue may not.

**A cache for 10,000 people?** The queries take a few milliseconds, so today it is a small gain per request. But the work
grows with the number of employees, while a cached answer always costs the same.

**SQL instead of an ORM.** Medians and comparisons between colleagues are easier to write, read and speed up in SQL. The
price is writing the result types by hand.

**Page numbers.** HR can see the total and jump to a page. Very deep pages get slower, which doesn't matter at this size.

**Fixed exchange rates.** They are only used to sort salaries from different countries. Live rates would make today's order
differ from yesterday's without any change in pay.

**No pay gaps for groups under five.** A small group says little, and could reveal what one person earns.

**No sign-in.** It is not in the brief, and doing it halfway is worse than not at all. It comes first before real use.

**Databases are downloaded during the image build.** PostgreSQL and Redis come from their official Docker images, fixed to
PostgreSQL 17 and Redis 7.4. A smaller update can still arrive with a later build, and a build needs the internet. It would be
safer to install them from installation files that we downloaded once and keep ourselves, so that a new version can't cause a
surprise. The price would be storing those files and updating them by hand for security fixes.

## What works well

- **Internal and external databases.** The same image uses its own PostgreSQL and Redis, or external ones, by settings only.
- **Scaling can be tested locally.** `make up-scaled` runs many containers with Docker alone, without Kubernetes.
- **API and UI tests with Playwright.** `make apitest` and `make uitest` test the real image from the outside.
- **A cache in the API.** Insights come from Redis until an employee changes.
- **A queue for heavy work.** Imports run in the background, are tried again after a failure, and don't hold up the API.
