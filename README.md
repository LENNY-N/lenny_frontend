## Run

```
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:5173. The app uses the live server set in `.env.local` (`VITE_API_URL`). Restart `npm run dev` after changing it.

Google sign-in needs `VITE_GOOGLE_CLIENT_ID` in `.env.local`.

## Build

```
npm run build
npm run preview
```

## Admin account

Admins can't sign up from the app. To test the admin pages:

1. Create a normal account.
2. Ask the backend team to add the `ADMIN` role to it
3. Log out and log in again.
