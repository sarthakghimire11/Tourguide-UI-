# TourGuide UI — Free deployment guide

**Architecture:** Vercel (React/Vite static site + `/api` rewrite) → Render Free web service (Express + Socket.IO, one persistent process) → MongoDB Atlas M0 · Cloudinary · Brevo (HTTPS e-mail API) · eSewa **sandbox**.

Nothing here is deployed for you. Follow the steps in order; every secret goes into the host's dashboard, never into git or a `VITE_` variable.

## 0. Before you start
1. Put `tourguide-backend` and `tourguide-frontend` in two GitHub repos (or one monorepo). `.gitignore` already excludes `.env` and `node_modules`.
2. Generate two different secrets (run twice):
   `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

## 1. MongoDB Atlas (M0 free)
1. Create a cluster (M0) → **Database Access** → add a user with a strong password, role *readWrite* on database `tourguide` only.
2. **Network Access** → add `0.0.0.0/0`. (Render Free has no fixed outbound IP, so this is required; the database user/password is the protection. Use a long random password.)
3. **Connect → Drivers** → copy the `mongodb+srv://…` string, put the user, password and database name in it:
   `mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/tourguide?retryWrites=true&w=majority`
   (URL-encode special characters in the password.) This is `MONGO_URI`.
4. Use a **separate** Atlas database/user for any testing. The test-suite refuses to run against `mongodb+srv`/`mongodb.net`.

## 2. Cloudinary (free)
1. Dashboard → copy **Cloud name**, **API key**, **API secret** → `CLOUDINARY_CLOUD_NAME / _API_KEY / _API_SECRET`.
2. Nothing else to configure: the backend uploads verification documents as `type: authenticated` (private) and serves them only via 5-minute signed URLs. Large videos are uploaded straight from the browser with a server-signed request (limit in code: 100 MB — confirm the current cap for your plan in the Cloudinary console).
3. Optional hardening: *Settings → Security → Restricted media types* — leave PDFs/ZIP delivery restricted.

## 3. E-mail (Render Free blocks SMTP 25/465/587 → use an HTTPS API)
**Brevo (recommended, 300 mails/day free)**
1. Create an account → *SMTP & API → API keys* → create a key → `BREVO_API_KEY`.
2. *Senders, Domains & IPs → Senders* → add and **verify** the sender address you will use. `EMAIL_FROM="TourGuide UI <your-verified-address>"`.
3. `EMAIL_PROVIDER=brevo`.
(Alternative: Resend — `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`; Resend only sends from a verified domain, or `onboarding@resend.dev` to your own address for testing.)
If the provider rejects a message the API now answers **503 `EMAIL_SEND_FAILED`** and the UI tells the user the code was *not* sent — it never claims success.

## 4. Render (backend)
1. *New → Web Service* → connect the backend repo. Runtime **Node**, region nearest to your Atlas cluster, instance type **Free**.
2. Build command `npm ci --omit=dev` · Start command `npm start` · **Health Check Path `/health`** · Auto-Deploy **off** (or leave on if you prefer; nothing deploys until you click).
   (`render.yaml` in the repo does the same if you use *Blueprints*.)
3. Environment variables (Render → Environment):

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `NODE_VERSION` | `22` |
| `MONGO_URI` | Atlas string from step 1 |
| `CLIENT_URL` | your Vercel URL, e.g. `https://tourguide-xyz.vercel.app` (comma-separate extra origins/custom domains; no trailing slash) |
| `BACKEND_URL` | your Render URL, e.g. `https://tourguide-api.onrender.com` (used for the eSewa callback) |
| `JWT_ACCESS_SECRET` | random 48-byte hex |
| `JWT_REFRESH_SECRET` | a *different* random 48-byte hex |
| `TRUST_PROXY_HOPS` | `2` (Vercel → Render). Verify below. |
| `COOKIE_SAMESITE` | `strict` |
| `CLOUDINARY_*` | step 2 |
| `EMAIL_PROVIDER`, `BREVO_API_KEY`, `EMAIL_FROM` | step 3 |
| `ESEWA_MODE` | `sandbox` |
| `ESEWA_PRODUCT_CODE` / `ESEWA_SECRET_KEY` | leave unset in sandbox (built-in public test values) |
| `BOOKING_HOLD_MINUTES` | `30` (optional) |

   The server **refuses to start** (and logs which setting is wrong, without printing values) if secrets are missing/short/identical or Cloudinary/e-mail settings are absent.
4. Deploy. When it is live open `https://<service>.onrender.com/health` → `{"status":"ok"}`. `/health/ready` additionally checks MongoDB.
5. **Create the first admin** (once). Render *Shell* is not available on Free, so run it from your computer, pointing at Atlas:
   ```bash
   cd tourguide-backend && npm ci
   MONGO_URI='mongodb+srv://…' ADMIN_EMAIL='you@example.com' ADMIN_PASSWORD='Str0ng#Passphrase' npm run seed
   ```
   It creates the admin only if that e-mail does not exist, never changes an existing account, never approves professionals, never prints the password. Professionals are approved by you in the admin dashboard.
6. **Free-tier behaviour to expect:** the service sleeps after ~15 min without traffic and takes ~1 min to wake; 750 free instance-hours/month; ephemeral disk (nothing is stored locally — all files go to Cloudinary). Free instances cannot scale beyond one, which is what the in-memory Socket.IO presence assumes. To keep it awake for a demo, use an external uptime pinger on `/health` (note it consumes your 750 h).

## 5. Vercel (frontend)
1. In `tourguide-frontend/vercel.json` replace `REPLACE_WITH_RENDER_URL` with your Render subdomain (e.g. `tourguide-api`). Commit.
2. *Add New → Project* → import the frontend repo. Framework **Vite** (auto), build `npm run build`, output `dist`.
3. Environment variables (Production **and** Preview if you use previews):
   - `VITE_SOCKET_URL` = `https://<service>.onrender.com` (WebSockets cannot pass through Vercel rewrites).
   - Do **not** set `VITE_API_BASE_URL` — the app calls same-origin `/api`, which Vercel rewrites to Render. That keeps the HttpOnly refresh cookie first-party, so `SameSite=Strict` works and the token never touches `localStorage`.
   - No secret may ever be placed in a `VITE_` variable.
4. Deploy. Then set Render `CLIENT_URL` to the final Vercel URL (and any custom domain) and redeploy the backend.
5. **Verify the proxy hop count** once: set `DEBUG_IP=true` on Render, open `https://<vercel-url>/api/_debug/ip` — `ip` should be *your* public IP. If it shows a Vercel/Render address change `TRUST_PROXY_HOPS` (1 or 3) until it matches, then **remove `DEBUG_IP`**.

## 6. eSewa (sandbox)
- `ESEWA_MODE=sandbox` uses `rc-epay.esewa.com.np` with eSewa's public test merchant (`EPAYTEST`). Test eSewa ID/password/MPIN are listed in eSewa's developer docs.
- The browser is redirected back to `BACKEND_URL/api/payment/esewa/success|failure`; the backend verifies the signature **and** asks eSewa's status API before marking anything paid. The secret key never reaches the frontend.
- Going live later = set `ESEWA_MODE=live`, your real `ESEWA_PRODUCT_CODE` and `ESEWA_SECRET_KEY` (startup fails if they are missing). It is never inferred from `NODE_ENV`.
- Refunds: cancelling a paid booking only creates a *refund request*; an admin records the real eSewa/bank refund reference (`PATCH /api/payment/refund/:bookingId`) — it can't be marked refunded without one.

## 7. Smoke test after deploy (10 minutes)
1. `/health` → ok; open the Vercel site; sign up with a real mailbox → OTP e-mail arrives → verify → log in.
2. Reload the page → you stay logged in (refresh cookie) ; log out → refresh no longer works.
3. Admin: log in with the seeded admin → *Pending professionals* shows only professionals; open a document → it opens via a short-lived link that stops working after ~5 minutes.
4. Create a hotel as an approved partner; book it as a tourist; pay with eSewa sandbox; the booking turns *confirmed*.
5. Two browsers: chat both ways, typing indicator, online dot; reload one — conversation and presence come back.
6. Upload a video as admin (browser → Cloudinary direct).

## 8. Production checklist
- [ ] Secrets only in Render/Vercel dashboards; `.env` never committed; Atlas user is least-privilege.
- [ ] `JWT_*` secrets ≥ 32 chars, different from each other and from any value used in development.
- [ ] `CLIENT_URL` equals your real front-end origin(s) only.
- [ ] `/health` is the Render health check; `DEBUG_IP` removed.
- [ ] `ESEWA_MODE=sandbox` until you have merchant credentials.
- [ ] Brevo sender verified; test a real OTP e-mail from the deployed site.
- [ ] Atlas: alerts on, M0 storage (512 MB) monitored; Cloudinary quota monitored.
- [ ] Admin account created via `npm run seed`; default/test accounts removed.
- [ ] Old public Cloudinary URLs for already-uploaded verification documents (pre-hardening) — see *Known limitations* in `FIX_REPORT.md`.
- [ ] Run `npm audit --omit=dev` before each release; never `npm audit fix --force`.

## 9. Scaling beyond one instance (documented, not enabled)
Free tier = one instance, which is what this build assumes. For two or more instances you need (a) `@socket.io/redis-adapter` + a Redis (Upstash free) so rooms/events cross instances, (b) presence kept in Redis instead of the in-process `Map` in `src/app/socket.js`, (c) the booking-expiry job guarded by a lock (or run on one instance only). Booking capacity, payments, OTP and rate-limits already live in MongoDB and are multi-instance safe, except the in-memory HTTP rate-limit counters (use `rate-limit-redis`).

## 10. Troubleshooting
| Symptom | Likely cause |
|---|---|
| First request takes ~1 min | Render Free was asleep. Normal. |
| Login works but you're logged out on reload | `vercel.json` rewrite still has the placeholder, or you set `VITE_API_BASE_URL` to the Render URL (cross-site cookie blocked by `SameSite=Strict`). |
| CORS error in console | `CLIENT_URL` on Render doesn't exactly match the browser origin (scheme, no trailing slash). |
| Chat shows "connecting…" | `VITE_SOCKET_URL` missing/wrong, or Render is waking up. |
| 503 "could not send e-mail" | Brevo key/sender not verified; check Brevo logs. |
| Server exits at start | Read the "Configuration problem:" lines in Render logs. |
| Everyone shares one rate-limit | `TRUST_PROXY_HOPS` too low (all traffic looks like one IP) — see §5.5. |
