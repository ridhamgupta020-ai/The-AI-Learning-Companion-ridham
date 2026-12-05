# MENTORA Deployment Guide

MENTORA supports both **single-service deployment** (Render serving both API and Vite-built static frontend) and **split free-tier deployment** (Frontend on **Vercel**, Backend on **Render**, AI via **Google Gemini API no-cost tier**).

---

## 1. AI Setup (Google Gemini API Free Tier)
1. Create or open a project in **Google AI Studio** and generate a Gemini API key.
2. Note free-tier quota limits (requests per minute / tokens per day). Do not assume unlimited quota; MENTORA includes Express rate limiting (`25` messages/min per IP, `60` API requests/min per IP) and a clearly labeled rule-based fallback if upstream quota is exceeded.
3. Never expose `GEMINI_API_KEY` in frontend code or `VITE_*` variables.
4. **Video Explanations & AI Video Generation**: MENTORA's default video explanation uses a built-in synchronized animated Binary Search player with live captions and a full transcript (requiring zero extra APIs or billing). You can optionally configure a trusted external HTTPS educational video via `BINARY_SEARCH_VIDEO_URL` or `VITE_BINARY_SEARCH_VIDEO_URL`. Note that generative AI video models (such as Veo) are **not** included in the free Gemini API tier and require separate paid Google Cloud / paid Gemini API billing if ever added.

---

## 2. Backend Deployment (Render Free Web Service)
1. Push this repository to GitHub.
2. In Render, click **New + -> Web Service** and connect the repository.
3. Configure service settings:
   - **Root Directory:** Repository root (leave blank / `.`) where `package.json` and `bun.lock` reside
   - **Runtime:** Node (v22+) with Bun (`1.4.5`)
   - **Build Command:** `bun install --frozen-lockfile && bun run build` (commit both `package.json` and `bun.lock` together whenever dependencies change)
   - **Start Command:** `npm start` (runs `node server.ts` with `NODE_ENV=production` or set `NODE_ENV=production` in Render env vars)
4. Add Environment Variables in Render:
   - `NODE_ENV=production`
   - `GEMINI_API_KEY=<your-gemini-api-key>`
   - `CORS_ORIGINS=https://the-ailearningcompanionridham.vercel.app,http://localhost:5173`
   - `APP_URL=https://<your-render-service>.onrender.com`
   - *(Optional)* `BINARY_SEARCH_VIDEO_URL=<trusted-https-video-url>`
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
   - *(Optional)* `VITE_BINARY_SEARCH_VIDEO_URL=<trusted-https-video-url>`
4. Deploy. Ensure `CORS_ORIGINS` on Render includes your Vercel production origin (plus `*.vercel.app` preview deployments are automatically supported).

---

## 4. Operational Notes & Limitations
- Render's free web service spins down after inactivity; the first request after idle may take ~30–50 seconds to wake.
- Active Socratic runs and chat history are persisted to `.data/runs.json` and `.data/chats.json` across restarts; however, Render's free web service uses an ephemeral filesystem that resets on redeploy or instance replacement.
