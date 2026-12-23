# Sweety — Blood Glucose Tracker

Sweety is a personal journal for recording blood glucose before breakfast and after meals. Pick a date to see that day's readings, correct an entry, or compare the day's results with a monthly summary.

![Sweety dashboard showing a daily report and three readings](docs/screenshots/daily.png)

[More screenshots](docs/screenshots/) · [Test results](docs/verification.md)

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | React, Vite, CSS |
| Backend | Node.js, Express |
| Database | PostgreSQL, node-postgres (`pg`) |
| Authentication | bcrypt for password hashing, JSON Web Tokens for sessions |
| Testing | Vitest, Supertest, Node's test runner, Playwright with Python |

## Project structure

```text
sweety/
├── client/
│   ├── src/                React components, styles and API calls
│   └── vite.config.js      Development and preview API proxy
├── server/
│   ├── src/
│   │   ├── db/             PostgreSQL schema and connection pool
│   │   ├── routes/         Authentication, readings and health endpoints
│   │   ├── app.js          Express app
│   │   └── server.js       Server entry point
│   ├── scripts/seed.js     Demo account and sample readings
│   ├── tests/              Unit tests
│   └── integration/        Tests against PostgreSQL
├── tests/browser_workflow.py
├── docs/                   Screenshots and verification results
└── .env.example            Server configuration template
```

## Workflow

1. Register with your name, email and password, or sign in with the [demo account](#demo-account). Each account has its own journal.
2. Choose a date. The dashboard opens on today.
3. Select **Add reading**, choose a time slot and enter a whole number from 40 to 600 mg/dL. The four slots are **Morning (fasting)**, **After breakfast**, **After lunch** and **After dinner**.
4. Use the pencil to edit a reading or the bin to delete it. Sweety asks for confirmation before deleting and refreshes the report after each change.

Each report shows the highest, lowest and average glucose level, plus the reading count. Switching tabs keeps the selected day's individual readings visible.

| Report | Example for a selected date of 15 March |
| --- | --- |
| Daily | 15 March only |
| Month to date | 1–15 March, inclusive |
| Previous month | All of February, including 29 February in a leap year |

## Setup and commands

You'll need Node.js 22.12 or newer, npm and a running PostgreSQL server with `psql` on your PATH. The commands below use PowerShell.

### Install dependencies

```powershell
git clone https://github.com/Madhu192005/sweet.git sweety
cd sweety
npm ci --prefix server
npm ci --prefix client
```

Run the remaining commands from the repository root.

### Set up PostgreSQL

Open the PostgreSQL shell as an administrator.

```powershell
psql -U postgres -d postgres
```

Create the application role and database. The `\password` command prompts you to choose a password for `sweety_app`.

```sql
CREATE ROLE sweety_app LOGIN;
\password sweety_app
CREATE DATABASE sweety OWNER sweety_app;
\q
```

Back in PowerShell, apply the schema in order. You can rerun these commands on an older installation to add the name column.

```powershell
psql -h localhost -U sweety_app -d sweety -v ON_ERROR_STOP=1 -f server/src/db/001_create_users.sql
psql -h localhost -U sweety_app -d sweety -v ON_ERROR_STOP=1 -f server/src/db/002_create_readings.sql
```

### Configure the server

On first setup, copy the [environment template](.env.example) and generate a signing key.

```powershell
Copy-Item .env.example server/.env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Edit `server/.env` with your local values. Git ignores this file.

| Variable | What to enter |
| --- | --- |
| `DATABASE_URL` | `postgresql://sweety_app:YOUR_PASSWORD@localhost:5432/sweety` with your database password. Percent-encode special characters. |
| `JWT_SECRET` | Paste the generated key here. The server requires at least 32 bytes. |
| `PORT` | Defaults to `3000`. Restart Express and Vite if you change it. |

### Demo account

To try all three reports without entering readings by hand, run the seed script against your local database.

```powershell
npm run seed --prefix server
```

| Email | Password |
| --- | --- |
| `robin.demo@example.invalid` | `Sweety-Demo-2026!` |

The script creates a fictional user and seven sample readings across today, the first of this month and the previous month. Running it again restores the sample values for matching dates and slots while keeping other entries.

### Start the app

In the first terminal, start the API.

```powershell
npm run dev --prefix server
```

In a second terminal, start the React client.

```powershell
npm run dev --prefix client
```

Open the address printed by Vite, usually [localhost:5173](http://localhost:5173). The [API health check](http://localhost:3000/api/health) shows whether Express can reach PostgreSQL.

### Run tests and build

The integration tests use the configured PostgreSQL database and clean up their temporary accounts.

```powershell
npm test --prefix server
npm run test:db --prefix server
npm run lint --prefix client
npm run build --prefix client
```

The production build goes into `client/dist`. To run the browser test, keep the API running and start the preview server.

```powershell
npm run preview --prefix client -- --host 127.0.0.1 --port 4173 --strictPort
```

With Chrome and Python installed, run the following in another terminal.

```powershell
python -m pip install playwright
python tests/browser_workflow.py
```

To check both dependency trees for known vulnerabilities, run these commands.

```powershell
npm audit --prefix server
npm audit --prefix client
```

## Notes

### Assumptions

- Each slot holds one reading per person per day, so the daily limit is four. Future dates are blocked.
- The browser, API and seed script use local calendar dates. They should share a time zone.
- Every reading counts equally toward the average, which is rounded to one decimal place. Empty periods show a count of zero and dashes for glucose values.

### What I'd improve with more time

I'd run the PostgreSQL and browser tests automatically on every pull request. I'd also check the date picker and reading forms in Firefox and Safari, since the current browser tests run in Chrome.
