# MENTORA Deployment Guide

MENTORA supports both **single-service deployment** (Render serving both API and Vite-built static frontend) and **split free-tier deployment** (Frontend on **Vercel**, Backend on **Render**, AI via **Google Gemini API no-cost tier**).

---

## 1. AI Setup (Google Gemini API Free Tier)
1. Create or open a project in **Google AI Studio** and generate a Gemini API key.
2. Note free-tier quota limits (requests per minute / tokens per day). Do not assume unlimited quota; MENTORA includes Express rate limiting (`25` messages/min per IP, `60` API requests/min per IP) and a clearly labeled rule-based fallback if upstream quota is exceeded.
3. Never expose `GEMINI_API_KEY` in frontend code or `VITE_*` variables.

---

## 2. Backend Deployment (Render Free Web Service)
1. Push this repository to GitHub.
2. In Render, click **New + -> Web Service** and connect the repository.
3. Configure service settings:
   - **Runtime:** Node (v22+)
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start` (runs `node server.ts` with `NODE_ENV=production` or set `NODE_ENV=production` in Render env vars)
4. Add Environment Variables in Render:
   - `NODE_ENV=production`
   - `GEMINI_API_KEY=<your-gemini-api-key>`
   - `FRONTEND_URL=https://<your-vercel-app>.vercel.app` (required when hosting frontend separately on Vercel for strict CORS allowlisting)
   - `APP_URL=https://<your-render-service>.onrender.com`
5. Verify health endpoint after deploy:
   ```bash
   curl https://<your-render-service>.onrender.com/api/health
   ```

---

## 3. Frontend Deployment (Vercel)
If hosting the frontend separately on Vercel:
1. Import the same GitHub repository into Vercel.
2. Configure Build & Output Settings:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add Environment Variable in Vercel:
   - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`
4. Deploy. Ensure `FRONTEND_URL` on Render matches your exact Vercel production URL (`https://...vercel.app`).

---

## 4. Operational Notes & Limitations
- Render's free web service spins down after inactivity; the first request after idle may take ~30–50 seconds to wake.
- Because no user database or authentication is required, runs live in backend memory. Redeploying or restarting the Render instance clears active runs.
