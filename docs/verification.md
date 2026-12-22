# Submission verification

Verified on 22 December 2026 using a local Express server, PostgreSQL 19 and the Vite production build in Chrome. The available specification is the Phase 3 feature list and the repository schema. The original internship handout and its numbered validation rules were unavailable, so organizer-specific wording and requirements still need comparison against that handout.

## Feature audit

| Requirement | Observed result |
| --- | --- |
| Register, log in, protected dashboard, log out | Chrome registered a new account, rejected a mismatched confirmation and incorrect login, signed in, and redirected a logged-out dashboard visit to login. |
| Session expiry | Restoring an expired session returned the user to login with an expiry message. API tests also exercised missing and expired tokens. |
| Select date and manage readings in four slots | Created all four slots, edited a value, reloaded the page and found the saved values. The add button became unavailable after the fourth slot. |
| Delete confirmation | Cancel preserved the reading. Confirm removed it and refreshed the list and report. |
| Daily, month-to-date and previous-month reports | Chrome asserted all four cards after changing dates, switching periods, adding, editing and deleting readings. Fixtures crossed the December–January boundary. The daily list stayed on the selected date. |
| Loading, empty states, validation and duplicate submission | Paused a real report request and observed the loading message. The empty journal showed a prompt. A duplicate slot showed an error. Two immediate form submissions issued one POST. |
| Responsive interface | At 360 px, Chrome reported no horizontal overflow and the reading dialog was in view. A separate 390 px capture records the seeded dashboard. |
| Database persistence and isolation | Two users saved different readings in the same date and slot. The first user's list and aggregates contained only that user's data. Attempts by the second user to update or delete the first user's reading returned 404. |

## Reading validation evidence

These are five independently tested checks from the available schema and application. Registration tests also covered invalid email, duplicate email, an empty password and the bcrypt byte limit.

| Check | Inputs and results |
| --- | --- |
| Required fields | Omitting date, slot or value on create and edit returned 400. |
| Calendar date | Rejected 30 February 2026. Accepted 29 February 2024. |
| Allowed time slot | Accepted all four supported slots. Rejected an unsupported slot through the API and the database constraint. |
| Whole-number glucose in range | Accepted 40 and 600. Rejected 39, 601, 120.5 and a numeric string through the API. Chrome also prevented submission of 601. |
| Unique user/date/slot | Duplicate creation returned 409. The schema suite confirmed that a different user or date can reuse the same slot. The unique constraint and four-slot restriction cap a user at four readings per date. |

## Results

| Check | Result |
| --- | --- |
| Backend unit suite | 10 passed across 2 files |
| Real PostgreSQL integration suite | 3 passed, 0 failed, 0 skipped |
| Frontend lint | Passed |
| Production build | Passed |
| Chrome workflow | Passed, including expiry, duplicate submission, persistence, responsive layout, loading and report refresh. No uncaught page errors. |
| Dependency audits | Client and server each reported 0 known vulnerabilities, including development dependencies. |
| Demo seed | Ran twice. The second run preserved all 7 IDs, owners, dates, slots and values. Signed in with the documented credentials. |
| Environment and Git | Both example files matched the API's configuration keys. Private environment files, dependencies, build output, coverage and the local database were excluded. |

The seeded dashboard on 22 December produced these independently checked values. Glucose statistics are in mg/dL.

| Period | Highest | Lowest | Average | Count |
| --- | ---: | ---: | ---: | ---: |
| Daily | 134 | 98 | 118 | 3 |
| Month to date | 134 | 98 | 120.5 | 4 |
| Previous month | 141 | 94 | 121.7 | 3 |

The audit found that Vite's proxy always used port 3000 even when Express was configured for another port. The fix reads the configured server port. Verified both development and preview proxy targets with port 3486, then used the production build for the end-to-end run.
