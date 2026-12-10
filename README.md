# Slide & Glide Membership Desk

A staff-friendly membership ledger and post-session WhatsApp summary card workspace backed by Google Sheets and Firebase Google Sign-In.

## Deploying to Vercel

This app builds as a static **Vite + React** single-page application (`dist/`). All Google Sheets operations run client-side via OAuth after staff sign in with Google.

1. Push this repository to GitHub/GitLab/Bitbucket and import it in **Vercel**.
2. Vercel automatically reads `vercel.json` (`Framework Preset: Vite`, `Build Command: npm run build`, `Output Directory: dist`).
3. *(Optional)* Add `VITE_DEFAULT_SPREADSHEET_ID` in **Vercel → Project Settings → Environment Variables** if you want to point to a different default Google Sheet.
4. Deploy.
5. **Important for Google Sign-In**: Copy your deployed Vercel domain (for example `your-app.vercel.app`) and add it in:
   - **Firebase Console → Authentication → Settings → Authorized domains**
   - *(If prompted by Google OAuth)* **Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client IDs → Authorized JavaScript origins** (`https://your-app.vercel.app`)
