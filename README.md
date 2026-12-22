# Sweety — Blood Glucose Tracker

Sweety is a personal glucose journal built with React, Vite, CSS, Express and PostgreSQL. Sign in, choose a date, and add, edit or delete readings in four daily time slots. The daily, month-to-date and previous-month reports show the highest, lowest and average glucose level in mg/dL, plus the reading count.

![Daily glucose report and individual readings for the fictional demo account](docs/screenshots/daily.png)

## Install and configure

Run the commands below from the repository root in PowerShell. Install Node.js 22.12 or newer, npm, and PostgreSQL with the `psql` command on your PATH. The submission was tested with Node 26, PostgreSQL 19 and Chrome.

```powershell
npm ci --prefix server
npm ci --prefix client
Copy-Item .env.example server/.env
```

Use the copy command on first installation. An existing `server/.env` holds your local settings.

Create a database owned by a local application role. In an administrator's `psql -U postgres -d postgres` session, run the following. The password prompt sets the password for the new role.

```sql
CREATE ROLE sweety_app LOGIN;
\password sweety_app
CREATE DATABASE sweety OWNER sweety_app;
\q
```

Apply both schema files as the application role. Supply its password when prompted.

```powershell
psql -h localhost -U sweety_app -d sweety -v ON_ERROR_STOP=1 -f server/src/db/001_create_users.sql -f server/src/db/002_create_readings.sql
```

Edit `server/.env` using the following settings. To generate a signing secret locally, run `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` and paste the output into the file.

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection URI such as `postgresql://sweety_app:YOUR_PASSWORD@localhost:5432/sweety`. Percent-encode special characters in the username and password. |
| `JWT_SECRET` | Private signing secret of at least 32 bytes. Both tracked example files leave it blank. |
| `PORT` | Express port, default `3000`. The Vite development and preview servers use it for the API proxy. Restart both servers after changing it. |

## Run the app

Start PostgreSQL, then run these in separate terminals from the project root.

```powershell
npm run dev --prefix server
```

```powershell
npm run dev --prefix client
```

Open the URL Vite prints (normally http://localhost:5173). The database-backed API health check at http://localhost:3000/api/health returns HTTP 200 when connected. Use the configured port if different.

## Demo account

```powershell
npm run seed --prefix server
```

| Email | Password |
| --- | --- |
| `robin.demo@example.invalid` | `Sweety-Demo-2026!` |

The seed writes seven fictional readings into the configured database in one transaction. It uses the seed machine's local calendar date. Three readings fall on today, one on the first of this month, and three in the previous month. On the first day of a month, today's readings span all four slots. Rerunning the seed restores the sample values for matching dates and slots and preserves other readings. It refuses to reuse a demo email with a different password. Use a local demo database for this public account.

## Reports and assumptions

- Dates are calendar dates. The dashboard opens on the browser's local date. For the demo, use the same local date as the seed machine.
- Time slots are Morning (fasting), After breakfast, After lunch and After dinner. Each user can save one whole-number value from 40 through 600 mg/dL per slot per date.
- Month to date runs from the first day of the selected month through the selected date, inclusive. Previous month includes every day of the preceding calendar month, including the December–January transition.
- Each recorded reading contributes equally to the average, rounded to one decimal. Empty periods show zero readings and dashes for the three glucose statistics. The list below the report always shows the selected day.
- Registration normalizes email addresses. Passwords are hashed with bcrypt. A successful login creates a one-hour bearer session in the browser tab. The API uses the authenticated user ID for every reading query.

## Run verification

Start PostgreSQL and apply the schema before the integration suite. Integration tests create temporary users and clean up their records.

```powershell
npm test --prefix server
npm run test:db --prefix server
npm run lint --prefix client
npm run build --prefix client
npm audit --prefix server
npm audit --prefix client
```

For the repeatable browser workflow, keep Express running, build the client, and start the preview server in another terminal.

```powershell
npm run preview --prefix client -- --host 127.0.0.1 --port 4173 --strictPort
```

With Chrome installed, run the following from the root. Python and Playwright are only needed for this optional browser test. The workflow uses the production build, real API and configured PostgreSQL database. It removes its temporary account after the run.

```powershell
python -m pip install playwright
python tests/browser_workflow.py
```

The production frontend is in `client/dist`. For static hosting, route `/api` to Express and serve `index.html` for frontend navigation. Configuration and start commands for the API remain in `server` (`npm start --prefix server`).

## Submission evidence

[Feature audit and actual test results](docs/verification.md)

The screenshots were captured in Chrome using the production build and the fictional seeded account.

| Account | Journal | Reports |
| --- | --- | --- |
| [Registration](docs/screenshots/registration.png) | [Daily dashboard](docs/screenshots/daily.png) | [Month to date](docs/screenshots/month-to-date.png) |
| [Login](docs/screenshots/login.png) | [Add reading](docs/screenshots/add-reading.png) | [Previous month](docs/screenshots/previous-month.png) |
| | [Mobile dashboard](docs/screenshots/mobile.png) | |

## Publishing

Create an empty **public** repository under the submitting GitHub account. Leave GitHub's README, license and gitignore options unselected so the existing commit history can be pushed directly. From this checkout, run the following and paste the HTTPS URL of that repository at the prompt.

```powershell
$repositoryUrl = Read-Host 'GitHub HTTPS URL for the empty repository'
git remote add origin $repositoryUrl
git push -u origin HEAD:main
git ls-remote --heads origin main
```

Open the repository in a signed-out browser to confirm public access. Submit the repository URL, demo credentials and any forms required by the internship organizer.

## Future improvements

Automate the existing PostgreSQL and browser suites in CI and extend browser coverage to Firefox and Safari.
