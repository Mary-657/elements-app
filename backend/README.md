# Backend setup

## Google sign-in

1. Create a **Web application** OAuth client ID in the Google Cloud Console and add the frontend origin (for example, `http://localhost:5173`) to its authorized JavaScript origins. If Vite runs on another port, authorize that origin too.
2. Add the client ID to `backend/.env`:

   ```env
   GOOGLE_CLIENT_ID=your-web-client-id
   ```

   The client ID is public. Do not put a Google client secret in the frontend.
3. Apply `migrations/001_google_auth.sql` to the configured MySQL database once.
4. Install backend dependencies with `npm install` from this directory, then start the API with `node server.js`.

The frontend loads the public client ID from `/api/auth/google/client-id`. Google ID tokens are verified by the API before an account is created or linked. Linking to an existing account requires Google's verified email claim.
