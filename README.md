# Sweety — Blood Glucose Tracker

Sweety is a personal glucose journal with daily, month-to-date and previous-month reports. Each report shows the highest, lowest and average glucose level, plus the reading count.

![Daily glucose dashboard](docs/screenshots/daily.png)

[Screenshots](docs/screenshots/) · [Test results](docs/verification.md)

## Tech stack

- **Frontend** — React, Vite, CSS, Recharts
- **Backend** — Node.js, Express, PostgreSQL, bcrypt, JWT
- **Testing** — Vitest, Supertest, Node.js test runner, Playwright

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

Sign in, choose a date and log a fasting or after-meal reading. Add, edit or delete entries to update the reports automatically.

**Bonus feature** — Open **Month to date** or **Previous month** to see the [Recharts glucose trend](docs/screenshots/monthly-trend.png). Hover over a point to see its date, time slot and exact value. Points are spaced by reading order, with missing slots skipped.

## Setup and commands

Use Node.js 22.12+, npm and PostgreSQL with `psql`. Run these PowerShell commands from the project root.

### Install

```powershell
npm ci --prefix server
npm ci --prefix client
Copy-Item .env.example server/.env
```

### Database

```powershell
psql -U postgres -d postgres -c "CREATE DATABASE sweety"
psql -U postgres -d sweety -v ON_ERROR_STOP=1 -f server/src/db/001_create_users.sql -f server/src/db/002_create_readings.sql
```

In `server/.env`, set `DATABASE_URL` to your local connection string, keep `PORT=3000` and use the output below for `JWT_SECRET`.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

### Run

```powershell
npm run seed --prefix server   # Optional demo data
npm run dev --prefix server    # Terminal 1
npm run dev --prefix client    # Terminal 2
```

Open [localhost:5173](http://localhost:5173). Sign in with `robin.demo@example.invalid` and `Sweety-Demo-2026!` after seeding, or register a new account.

### Test and build

```powershell
npm test --prefix server
npm run test:db --prefix server
npm run lint --prefix client
npm run build --prefix client
```

<details>
<summary>Browser test (requires Chrome, Python and the running API)</summary>

```powershell
npm run preview --prefix client -- --host 127.0.0.1 --port 4173 --strictPort
```

In another terminal, run

```powershell
python -m pip install playwright
python tests/browser_workflow.py
```

</details>

## Notes

**Assumptions** — The browser and server share a time zone. Each day allows one reading per slot, up to four total. Values must be whole numbers from 40 to 600 mg/dL. Future dates are blocked.

**With more time**, I'd automate the tests on pull requests and add Firefox and Safari coverage.
