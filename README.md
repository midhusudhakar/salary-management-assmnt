# Salary Manager

**Demo video:** [Download salary-manager-demo.mp4](docs/salary-manager-demo.mp4?raw=true) (49 seconds, 1.8 MB) and open it on your computer.


Employee records and salary insights for the HR Manager of an organisation with 10,000 people.

**Built with** Next.js and Mantine, Node.js and Express, PostgreSQL, Redis (cache and queue), Docker and Playwright.

## Start it

You need Docker, and Node.js 18 or newer for `npm`. `make setup` installs what is missing on Ubuntu and macOS.
The app and its tests always run on Node.js 22, inside containers.

```bash
make setup   # once per machine
make up      # build, start and seed, then open http://localhost:3000
```

Before you start:

- **Ubuntu 22.04 or 24.04 (64-bit)** is recommended. Other versions may need Docker and Node.js installed by hand.
- **On Ubuntu:** run `sudo apt-get install -y git make curl`. If `make setup` installs Docker, sign out and in again before `make up`.
- **macOS:** install [Homebrew](https://brew.sh) first, and open Docker Desktop once after `make setup`.
- **Windows:** use Ubuntu in WSL.

The first start creates 10,000 employees. A restart keeps your data and never seeds again.

## What it does

- **Employees:** add, edit, delete, search, filter and sort, with a history of every salary change and its reason.
- **Import:** add up to 10,000 employees from a CSV file, with a clear message for every row that needs attention.
- **Insights:** minimum, maximum, average and median salary per country, the average for a job title in a country, and the
  people whose salary is furthest from others with the same job.

## How it works

```mermaid
flowchart LR
  HR([HR Manager]) --> Web[Next.js]
  Web -->|/api| API[Express API]
  API --> PG[(PostgreSQL)]
  API --> Cache[(Redis cache)]
  API -->|import job| Queue[(Redis queue)]
  Queue --> Worker
  Worker --> PG
```

There is **one image** for everything. `APP_ENV` chooses between development and production.

By default all of this runs in **one container**. Set `DATABASE_URL` and `REDIS_URL`, and the same code runs as many
containers that share external data stores. See [architecture](docs/architecture.md).

| Folder | Contents |
|---|---|
| `apps/api` | Express API, queue worker, migrations and seed |
| `apps/web` | Next.js website |
| `tests` | Playwright tests for the API and the screens |
| `docker`, `Dockerfile`, `compose*.yaml` | The image and the ways to run it |
| `deploy` | The live version |
| `docs` | [Plan](docs/plan.md), [architecture](docs/architecture.md), [decisions](docs/decisions.md), [performance](docs/performance.md), [use of AI](docs/ai-usage.md) |

## Live version

`make deploy` starts the app in production mode behind a password and prints a public HTTPS link. A free Cloudflare tunnel connects
the link to this machine, so no cloud account is needed. The link works while the machine is on, and a new start can change it.

**Sign in to the live version**

- **Username:** `hr`
- **Password:** exactly the password you entered when you ran `make deploy` for the first time. It is not saved in this
  repository. To choose a new one, run `make deploy-stop`, delete `deploy/.env` and run `make deploy` again.

## Commands

| Command | What it does |
|---|---|
| `make dev` | Start for development, with live reload |
| `make test` | Unit tests |
| `make apitest` | Build the image, start and seed a fresh copy, run the API tests and write a report |
| `make uitest` | The same for the tests in a browser |
| `make report` | Open the last test report |
| `make seed` | Delete all development employees and create 10,000 new ones |
| `make up-scaled API=3 WORKER=2` | Many containers on this machine |
| `make deploy` | Start the live version behind a password and print its public link |
| `make deploy-stop` | Take the live version offline |

`make help` lists them all.

## API

Everything is under `/api/v1`. Errors always look like `{ "error": { "message", "fields" } }`.

| Request | Purpose |
|---|---|
| `GET /employees` | List, with `search`, `country`, `department`, `sort`, `order`, `page` and `pageSize` |
| `POST /employees` | Add |
| `GET`, `PUT`, `DELETE /employees/:id` | View, change (send the `version` you started from) and delete |
| `GET /employees/:id/salary-history` | All salary changes |
| `POST /imports`, `GET /imports/:id` | Upload a CSV file and follow its progress |
| `GET /insights/countries` | Figures per country |
| `GET /insights/countries/:code/job-titles` | Figures per job title in one country |
| `GET /insights/pay-gaps` | People furthest from the median for their job |

## Settings

| Variable | Default | Meaning |
|---|---|---|
| `APP_ENV` | `production` | `development` runs the source code and reloads it |
| `DATABASE_URL` | built-in | External PostgreSQL |
| `REDIS_URL` | built-in | External Redis |
| `APP_ROLE` | `all` | `web`, `api`, `worker`, or `setup` for migrations and seed only |
| `SEED` | `true` | `false` keeps a new database empty |
| `API_URL` | `http://127.0.0.1:4000` | Where the website finds the API |
