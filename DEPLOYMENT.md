# TedBus deployment guide

Order matters: API first (so you have its URL), then the front end, then wire the two together.

## 0. Prerequisites
- GitHub repo containing this project (public).
- MongoDB Atlas cluster with your existing TedBus data; Database Access user; Network Access `0.0.0.0/0`.
- Brevo account (free): verify one **sender email** (Senders & IP), create an **API key** (SMTP & API).
- Google Cloud OAuth Web client (the client ID already in the code, or your own).

## 1. Generate keys (run locally)
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"   # JWT_SECRET
cd frontend/server && npm install && npx web-push generate-vapid-keys      # VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY
```

## 2. API on Render
1. Render → New → **Blueprint** → pick the repo (uses `render.yaml`), or New → Web Service with root dir `frontend/server`, build `npm install`, start `npm start`.
2. Environment variables (see `frontend/server/.env.example`):
   `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN` (set after step 3), `GOOGLE_CLIENT_ID`, `ADMIN_EMAILS` (your Google email = moderator), `EMAIL_PROVIDER=brevo`, `EMAIL_API_KEY`, `MAIL_FROM_EMAIL`, `VAPID_*`.
3. Deploy, then open `https://<service>.onrender.com/health` → `{"ok":true,"db":true}`.

## 3. Front end on Netlify
1. Edit `frontend/src/environments/environment.prod.ts`: set `apiUrl` to your Render URL **with trailing slash**. Commit and push.
2. Netlify → Add new site → Import from Git. `netlify.toml` supplies base `frontend`, build `npm ci && npm run build`, publish `dist/frontend/browser`.
3. Copy the Netlify URL.

## 4. Wire together
- Render → `CLIENT_ORIGIN` = Netlify URL (no trailing slash) → redeploy.
- Google Cloud Console → Credentials → your OAuth client → **Authorised JavaScript origins**: add the Netlify URL (and `http://localhost:4200`). Without this Google sign-in fails.

## 5. Verify
Open the Netlify URL in a private window (proves no login is needed). Sign in, post, change language/theme, send a test notification, plan a route, mark a trip completed, review it.
Free Render services sleep when idle: open `/health` a minute before recording the demo or evaluation.

## Local run
```bash
cd frontend/server && cp .env.example .env   # fill MONGODB_URI, JWT_SECRET ...
npm install && npm run dev                    # http://localhost:5000
cd .. && npm install && npm start             # http://localhost:4200
cd server && npm test                         # 17 backend tests
```
