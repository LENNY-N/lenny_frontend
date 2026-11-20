# LENNY Web

Front end of **LENNY**, a skilled-services marketplace for Addis Ababa.
React 18, Vite 5 and React Router 6, in plain JavaScript and CSS. English and Amharic.

## Requirements

- Node.js 18 or newer
- The LENNY backend running locally (default `http://localhost:8082`)

## First run

1. Start the backend and its database.
2. In this folder, run `npm install`, then `npm run dev`.
3. Open http://localhost:5173 and sign up as a Customer or a Service Provider.
4. To test the admin pages, make an admin account (next section).

No `.env.local` is needed. If your backend runs on another port, copy `.env.example` to `.env.local` and change `VITE_API_URL`. Restart `npm run dev` after changing it.

## Scripts

```
npm run dev        development server
npm run build      production build in dist/
npm run preview    serve the production build
```

## Admin account

There is no admin sign-up. Create a normal account first, then promote it in the database.

1. Open the database shell:

```
docker exec -it lenny-local-postgres-1 psql -U skilled_services -d skilled_services
```

2. Find the account id:

```
SELECT id, email FROM accounts;
```

3. Promote the account (paste the id between the quotes):

```
INSERT INTO account_roles (account_id, role) VALUES ('<account id>', 'ADMIN');
```

4. Log out and log in again with that account.

## Structure

```
src/
  api/          calls to the backend
  pages/        one file per screen
  components/   layouts and shared UI
  data/         static content and the Amharic dictionary
  utils/        auth, language, helpers
  assets/       images and icons
  styles.css    all styles
```
