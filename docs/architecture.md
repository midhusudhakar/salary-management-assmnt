# Architecture

## Two ways to run the same code

| | One container | Many containers |
|---|---|---|
| For | Development, tests and small installations | Many users |
| PostgreSQL and Redis | Inside the container | External, for example managed by a cloud provider |
| Image | `salary-manager` | The same |
| Settings | `APP_ENV` | `APP_ENV`, `APP_ROLE`, `DATABASE_URL`, `REDIS_URL` |
| Start | `make dev` or `make up` | `make up-scaled` |

The switch is configuration only. The startup script starts its own PostgreSQL if `DATABASE_URL` is not set, and its own
Redis if `REDIS_URL` is not set. `APP_ROLE` chooses which parts run.

`APP_ENV` chooses the mode. `production` runs the compiled code in the image, and is the default. `development` runs the source
code from your machine and reloads it. Any other value stops the container with an error.

```mermaid
flowchart TB
  subgraph one[One container]
    w1[Website] --> a1[API] --> p1[(PostgreSQL)] & r1[(Redis)]
    k1[Worker] --> p1 & r1
  end
```

```mermaid
flowchart TB
  user([HR]) --> web[Website]
  subgraph many[Many containers from the same image]
    web --> api1[API 1] & api2[API 2] & api3[API 3]
    w1[Worker 1]
    w2[Worker 2]
  end
  subgraph external[External services]
    pg[(PostgreSQL)]
    redis[(Redis: cache and queue)]
  end
  api1 & api2 & api3 --> pg & redis
  w1 & w2 --> pg & redis
```

`make up-scaled API=3 WORKER=2` starts this layout with Docker Compose. The number of API containers and workers is a setting.

A single container can't be copied to serve more users, because each copy would have its own separate data. Website, API and
worker keep no data themselves, so they can.

**The limits of this layout.** Everything runs on one machine, with one website container, and a person decides how many copies
there are. Kubernetes would be a possible next step: it spreads the same containers over several machines and adds copies when it
gets busy. The app is prepared for that, because each part is chosen with `APP_ROLE`, keeps no data and has a health check.

## The live version

```mermaid
flowchart LR
  visitor([Visitor]) -->|HTTPS| cf[Cloudflare]
  subgraph machine[This machine]
    tunnel[Tunnel] --> caddy[Caddy: asks for the password] --> app[One container, production mode]
  end
  tunnel -->|connects from the inside| cf
```

`make deploy` starts these three containers. The tunnel makes the connection to Cloudflare itself, so no port of the machine is
open to the internet. The live version has its own data, and development can keep running next to it.

## Changing a salary

```mermaid
sequenceDiagram
  participant W as Website
  participant A as API
  participant P as PostgreSQL
  participant R as Redis
  W->>A: PUT /employees/7 with version 3
  A->>P: Save if the version is still 3, and add to the history (one transaction)
  A->>R: Raise the version number of the cached insights
  A-->>W: Saved, now version 4
```

Every cached result has the version number in its name. Raising the number makes all old results unreachable in one step. A
slow request that started before the change saves its result under the old number, so it can't bring old figures back.

## Importing a file

1. The API saves the file in PostgreSQL, puts a small job on the queue and answers at once.
2. A worker checks every row, then saves the good ones and the result in **one transaction**.
3. The website asks for the result every second and shows the rows that need attention.

## Seeding only once

The migrations and the seed run before the application, under a lock in the database, so several containers can start at the same
time. The seed runs only if the table `seed_runs` is empty and there are no employees. Counting employees alone would not be
enough: after someone deletes everybody, a restart would bring them back.

## When something fails

| Problem | What happens |
|---|---|
| Redis is down | Everything still works from PostgreSQL, only slower. Imports wait. |
| Redis was down during an upload | The file is safe in PostgreSQL. Within about a minute and a half, a worker queues it. |
| A worker crashes during an import | Nothing was saved, and the import starts again. Nobody is added twice. |
| PostgreSQL is down | Requests fail with a clear error and `/readyz` reports it. The app recovers by itself when it is back. |
| A process in a container stops | The whole container stops, so Docker restarts it. |
| One API container stops | The others take over. A few requests can fail at that moment, 6 of about 5,800 in a test under load. |
| A new version is installed | The containers are replaced, so there is a short interruption. |
