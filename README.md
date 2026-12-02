# cidb LMS app (React + dummy data)

Mobile-first app for all five roles: learner, mentor, contractor, university and cidb administrator.
It reads all data from an API. Right now that API is a **mock server with dummy data**, so you can
swap in your real API later without touching any screen.

## Run it

```
npm install
npm start          # app on http://localhost:5173 and mock API on http://localhost:3001
```

Or in two terminals: `npm run dev` and `npm run api`.

**Sign in with a demo account.** The login screen shows buttons for each role.
The mock verification code is **1234**.

| Role | Phone |
|---|---|
| Learner (Naledi Khumalo) | 0710000001 |
| Mentor (J. Naidoo) | 0720000001 |
| Contractor (Build Co) | 0730000001 |
| University | 0740000001 |
| Administrator | 0750000001 |

Any other phone number starts the registration flow (type, details, eligibility check, share your data, profile).
The mock API keeps data in memory, so it resets when you restart it.

## Switch to your real API

1. Open `.env` and set `VITE_API_URL` to your API address, then restart `npm run dev`.
2. Set `VITE_SHOW_DEMO=false` in `.env` to hide the demo account buttons.
3. Open `src/api.js`. It is the only file that talks to the server. Change a path there if your route differs.
4. Replace the mock sign-in header in `send()` (`X-User-Id`) with your real token, for example `Authorization: Bearer ...`.
5. Your API must allow cross-origin requests (CORS) from the app's address.

Nothing else in `src` knows where the data comes from.

## What the API must provide

`src/api.js` lists every route next to its function. Responses use the same field names as
`cidb_lms_schema_mariadb.sql`, and `server/mock-api.js` shows the exact shape of each response.

| Area | Routes |
|---|---|
| Sign in | `POST /auth/request-code`, `POST /auth/verify`, `POST /eligibility`, `POST /register`, `GET /partners` |
| Learner | `GET /me/profile`, `GET/POST /logbook`, `GET/POST /entries`, `GET/PATCH /entries/:id`, `GET /logbook/export`, `GET /vacancies`, `GET /vacancies/:id`, `POST /vacancies/:id/interest`, `POST /qualifications`, `PATCH /consents/:orgId`, `GET /templates` |
| Mentor | `GET /mentor/learners`, `GET /mentor/learners/:id/entries`, `POST /entries/:id/signoff` |
| Contractor | `GET/POST /contractor/vacancies`, `GET /contractor/vacancies/:id/interest`, `GET /contractor/interested`, `GET /projects`, `POST /placements` |
| University | `GET /university/students`, `GET /university/students/:id`, `GET /university/students/:id/export`, `POST /nominations`, `POST /templates` |
| Administrator | `GET /admin/dashboard`, `GET /admin/users`, `POST /admin/invite`, `GET /admin/report` |
| Lists | `GET /meta` returns activities, provinces, disciplines, levels |

## Things to know when you build the real API

- **Sign-off.** The app sends `decision: "signed"` or `"rejected"` with an optional `comment`. Store `signed` as `accepted` in `entry_reviews.decision`, and set the entry's status to `signed_off` or `rejected`. A comment is required when rejecting. There is no rating.
- **Roles are enforced by the server.** The mock API returns 403 or 404 when a mentor, university or contractor asks for someone else's data. Do the same in the real API. The screens only hide things.
- **Dummy lists to replace.** Activities, levels and the template extra fields (learning outcome, competency element) in `server/seed.js` are placeholders. Replace them with the real values.
- **Province, not city.** Vacancies and projects use a province, matching the `province` column in the database.
- **Downloads.** CSV and PDF exports come from `GET .../export?format=csv|pdf` and `GET /admin/report`, returned as files.

## Folders

```
server/   mock API and dummy data (delete when your real API is ready)
src/api.js        every call to the server
src/pages/        auth, learner, mentor, contractor, university, admin screens
src/ui.jsx        shared pieces (page layout, tiles, loading and error states)
```
