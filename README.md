# Sweety - Blood Glucose Tracker

A personal blood glucose journal built with React, Vite, Express and PostgreSQL.
Register an account, sign in and select a date to manage readings. The daily
report covers that date. Month to date includes readings from the first of
the selected month through that date. Previous month covers the full preceding
calendar month. The daily list always shows the selected date.

## Requirements

- Node.js and npm
- PostgreSQL

## PostgreSQL setup (Windows)

1. Install PostgreSQL using the Windows installer from
   [postgresql.org/download/windows](https://www.postgresql.org/download/windows/).
   Remember the password chosen for the `postgres` database user.
2. In pgAdmin's Query Tool or `psql`, create the application database:

   ```sql
   CREATE DATABASE sweety;
   ```

3. From the project root, apply the schema files in order:

   ```powershell
   psql -U postgres -d sweety -f server\src\db\001_create_users.sql
   psql -U postgres -d sweety -f server\src\db\002_create_readings.sql
   ```

4. Copy `.env.example` to `server\.env` and set `DATABASE_URL` to use the
   password you chose. Set `JWT_SECRET` to a locally generated random signing
   key of at least 32 bytes. Keep both values in the ignored `server\.env`.

## Development

Install dependencies in each application:

```powershell
cd client
npm install
npm run dev
```

In another terminal:

```powershell
cd server
npm install
npm run dev
```

The API health check is available at `http://localhost:3000/api/health`.
It returns HTTP 200 when PostgreSQL is reachable and HTTP 503 otherwise.
Open the URL printed by Vite. The development server and Vite preview proxy
`/api` requests to Express on port 3000. When hosting the built client, route
`/api` to Express and serve `index.html` for frontend navigation.

## Tests and production build

Run the API tests with `npm test` from `server`. Run `npm run lint` and
`npm run build` from `client` to check the frontend.

The readings schema accepts glucose values from 40 to 600 mg/dL, inclusive.
Each user can record one reading per date in each of four slots:
`Morning (fasting)`, `After breakfast`, `After lunch`, and `After dinner`.

## Authentication

Send JSON with `email` and `password` to `POST /api/auth/register` to create
an account (201). Send the same fields to `POST /api/auth/login` to obtain a
one-hour bearer token. Use `Authorization: Bearer <token>` with
`GET /api/auth/me` to retrieve the signed-in user's ID and email.

Run `npm run test:db` from `server` after applying the schema to verify the
database constraints and authentication flow against PostgreSQL.
