# Submission verification

Checked the supplied internship requirements on 23 December 2026 using Express, PostgreSQL 19 and the Vite production build in Chrome.

## Feature audit

| Requirement | Observed result |
| --- | --- |
| Register, log in, protected dashboard, log out | Chrome registered with name, email and password, rejected a mismatched confirmation and incorrect login, signed in, and redirected a logged-out dashboard visit to login. |
| Session expiry | Restoring an expired session returned the user to login with an expiry message. API tests also exercised missing and expired tokens. |
| Select date and manage readings in four slots | Created all four slots, edited a value, reloaded the page and found the saved values. The add button became unavailable after the fourth slot. |
| Delete confirmation | Cancel preserved the reading. Confirm removed it and refreshed the list and report. |
| Daily, month-to-date and previous-month reports | Chrome asserted all four cards after changing dates, switching periods, adding, editing and deleting readings. Fixtures crossed the December–January boundary. The daily list stayed on the selected date and showed the four slots in order. All three reports displayed a friendly message for an empty account. |
| Loading, empty states, validation and duplicate submission | Paused a real report request and observed the loading message. The empty journal showed a prompt. A duplicate slot showed an error. Two immediate form submissions issued one POST. |
| Responsive interface | At 360 px, Chrome reported no horizontal overflow and the reading dialog was in view. A separate 390 px capture records the seeded dashboard. |
| Database persistence and isolation | Two users saved different readings in the same date and slot. The first user's list and aggregates contained only that user's data. Attempts by the second user to update or delete the first user's reading returned 404. |

## Reading validation evidence

Registration tests verified the saved name, rejected missing and blank names, and checked bcrypt hashes, email validation, duplicate email and the password byte limit.

| Mandatory rule | Evidence |
| --- | --- |
| Glucose required | Chrome showed "Glucose value is required." The API rejected omitted, null and empty values on create and edit. |
| Whole number from 40 through 600 mg/dL | Accepted 40 and 600. Chrome displayed the range and whole-number requirement for 39, 601 and 120.5. The API also rejected numeric strings. |
| One reading per slot per day | Duplicate creation returned 409 and the UI showed a date and slot conflict. PostgreSQL enforces uniqueness per user, date and slot. |
| Maximum four per day | The four permitted slots and unique constraint enforce the limit. Chrome disabled Add reading and displayed the daily limit. Attempting a fifth entry or moving a reading onto a full day returned 409. |
| No future dates | The date selector and create and edit dialogs showed a future-date error. Both write endpoints rejected tomorrow with HTTP 400. |

## Results

### Monthly glucose chart

The [Chrome screenshot](screenshots/monthly-trend.png) shows seven recorded points for December 1–23. Each tooltip's slot and value matched the authenticated API response. PostgreSQL integration assertions checked the selected date cutoff, the December–January boundary, chronological slot order and two-account isolation.

The production browser workflow passed at desktop and 360 px widths. It checked empty periods, a single point, switching dates and tabs, and automatic chart refresh after adding, editing and deleting readings. All 14 automated tests passed with the chart enabled.

### Project checks

| Check | Result |
| --- | --- |
| Backend unit suite | 11 passed across 2 files |
| Real PostgreSQL integration suite | 3 passed, 0 failed, 0 skipped |
| Frontend lint | Passed |
| Production build | Passed |
| Chrome workflow | Passed, including expiry, duplicate submission, persistence, responsive layout, loading and report refresh. No uncaught page errors. |
| Dependency audits | Client and server each reported 0 known vulnerabilities, including development dependencies. |
| Demo seed | Ran twice. Confirmed three readings today and retained the previous day's three readings without duplicates. Signed in with the documented credentials. |
| Environment and Git | Both example files matched the API's configuration keys. Private environment files, dependencies, build output, coverage and the local database were excluded. |

The seeded dashboard on 23 December produced these independently checked values. Glucose statistics are in mg/dL.

| Period | Highest | Lowest | Average | Count |
| --- | ---: | ---: | ---: | ---: |
| Daily | 134 | 98 | 118.0 | 3 |
| Month to date | 134 | 98 | 119.4 | 7 |
| Previous month | 141 | 94 | 121.7 | 3 |

The month-to-date total includes three readings retained from 22 December. A fresh seed on 23 December creates four current-month readings.
