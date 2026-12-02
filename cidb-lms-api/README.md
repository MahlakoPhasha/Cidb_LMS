# cidb LMS API

The real API for the cidb LMS app. It uses the **same routes and response shapes as the mock API**, so the
app works with it without changing any screen. Data is stored in MariaDB (the XAMPP database you already use).

**About the code:** it is a fixed dummy value (**1234**). Nothing is ever sent by email or SMS.

## Set it up (XAMPP)

1. Start **Apache and MySQL** in the XAMPP control panel.
2. Open phpMyAdmin, go to the **SQL** tab, and run `sql/schema.sql` (skip this if you already ran
   `cidb_lms_schema_mariadb.sql`: it is the same file). This creates the `cidb_lms` database.
3. Select the `cidb_lms` database, go to the **SQL** tab, and run `sql/seed.sql`. This loads the sample people and entries.
   Running it again resets the sample data.
4. In this folder:
   ```
   npm install
   npm start
   ```
   The API runs on http://localhost:3001. (Needs Node 20.6 or newer.)
5. Stop the mock API if it is running (both use port 3001). The app's `.env` already points at
   `http://localhost:3001`, so the app needs no change.

Settings live in `.env` (copy of `.env.example`). XAMPP's default is user `root` with no password,
which is what `.env` has. If your MySQL has a password, put it in `DB_PASSWORD`.

## Sample accounts (after loading `sql/seed.sql`)

| Role | Phone |
|---|---|
| Learner (Naledi Khumalo) | 0710000001 |
| Mentor (J. Naidoo) | 0720000001 |
| Contractor (Build Co) | 0730000001 |
| University | 0740000001 |
| Administrator | 0750000001 |

Sign in with the phone number and the code **1234**. A phone number that is not in the database starts registration.
The administrator can invite more people from the Users screen. An invited person signs in with their phone or email and code 1234.

## Important: the dummy code is for development only

Because the code is always 1234, **anyone who knows a registered phone number or email can sign in as that person.**
That is fine on your own computer. Before real people use it, you need a real way to confirm who someone is.
Also set `CORS_ORIGIN` to your app's address and use HTTPS.

## Turn off the demo header (recommended once things work)

By default the API also accepts the app's old `X-User-Id` header, so the app works unchanged. That header can be faked,
so anyone could act as the administrator. To close it:

1. In `src/session.jsx` of the app, change `login` to also pass the token:
   ```js
   const login = (u) => { localStorage.setItem('cidb_user', JSON.stringify(u)); setUserId(u.id, u.token); setUser(u) }
   ```
2. In `src/api.js` of the app, replace `setUserId` and the headers in `send()`:
   ```js
   const TOKEN_KEY = 'cidb_token'
   export const setUserId = (id, token) => {
     id ? localStorage.setItem(ID_KEY, String(id)) : localStorage.removeItem(ID_KEY)
     token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY)
   }
   // inside send(): headers: { 'Content-Type': 'application/json', ...(localStorage.getItem(TOKEN_KEY) ? { Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY)}` } : {}) },
   ```
3. Set `ALLOW_DEMO_HEADER=false` in this API's `.env` and restart it. Everyone signs in again.

The sign-in and registration responses include `user.token`. It is signed with `TOKEN_SECRET` and lasts 7 days.
Set `TOKEN_SECRET` to your own long random text.

## What is where

```
src/server.js   starts the API, CORS, signs-in check, error handling
src/routes.js   every route (learner, mentor, contractor, university, administrator)
src/db.js       MariaDB connection
src/util.js     tokens, CSV and PDF files, dropdown lists
sql/schema.sql  tables, triggers and views
sql/seed.sql    sample data
```

## Rules the API enforces

- A mentor sees and signs off only the learners assigned to them (`learner_logbooks.mentor_id`).
- A reject needs a comment. Each decision is a new row in `entry_reviews`, and the database stops anyone changing or deleting it.
- A university sees only students it nominated. A contractor sees only its own vacancies, projects and interested learners.
- Hours must be above 0 and at most 24. Submitting needs the template's required fields.
- Registration checks the eligibility rule again on the server, so the app cannot skip it.

## Not done yet

- **"Register someone else"** is accepted by the registration screen but is not stored. `learner_profiles.registered_by` is ready for it.
- **Passwords.** The app signs in with a code. A password login (like the "Welcome back" screen) needs a `password_hash` column and a login route.
- **Dropdown lists** (activities, levels, provinces, disciplines) are fixed values in `src/util.js`. Replace them with the real ones.
- **BUILD.** `projects.build_ref` is stored but nothing is read from or sent to BUILD.

## Optional: a safer database user than root

Run in phpMyAdmin, then put these in `.env` (`DB_USER`, `DB_PASSWORD`):
```sql
CREATE USER 'cidb_api'@'localhost' IDENTIFIED BY 'choose-a-password';
GRANT SELECT, INSERT, UPDATE, DELETE ON cidb_lms.* TO 'cidb_api'@'localhost';
FLUSH PRIVILEGES;
```
