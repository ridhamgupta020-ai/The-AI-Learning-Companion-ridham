# MENTORA — AI Learning Companion

**Tagline:** Learn by thinking. Not by memorising.  
**PromptWars Hackathon | Teach, Don't Tell**

MENTORA is a full-stack Socratic AI tutoring application for Binary Search. Instead of immediately handing out answers, MENTORA evaluates learner reasoning, diagnoses misconceptions, asks at most one neutral clarification question, delivers up to two progressive hints, and enforces a strict 3-turn tutoring state machine on the backend.

---

## Architecture Overview

### Tech Stack
- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide React, Vite
- **Backend:** Node.js (v22+), Express.js, Helmet, CORS, Express Rate Limit
- **AI Engine:** Google Gemini API (`@google/genai`, `gemini-4-hydrogen`) with strict `responseSchema` JSON output

### AI Architecture & Server-Enforced Tutoring Flow
1. **Untrusted Input Boundary:** All learner responses are wrapped inside `<learner_message>` delimiters and filtered by both deterministic pattern checks and Gemini prompt-injection classification.
2. **Structured Evaluation:** Gemini returns structured JSON (`assessment`, `action`, `feedback`, `misconception`, `hint`, `nextStep`, `evidenceExplanation`) grounded in the Official Concept Card and Official Practice Problem (`[3, 8, 12, 17, 23, 31, 38, 42, 56]`, target `31`).
3. **Server State Machine:** The backend independently tracks and enforces:
   - `runId`, `turnCount` (max `3`), `hintCount` (max `2`), `clarificationUsed` (max `1`), `conversationHistory`, `understandingLabel`, and `runStatus`.
   - Every submission—including empty messages, off-topic messages, and prompt-injection attempts—consumes 1 turn.
   - If a neutral clarification is used on Turn 1, Turn 2 may deliver at most Hint 1.
   - Clicking **Show Solution** consumes a turn, ends the run immediately, reveals the complete 3-iteration reference trace, and assigns `Getting Started`.
   - Understanding labels are strictly rule-bound:
     - `Demonstrated Understanding`: Correct before receiving any hint.
     - `Developing`: Correct after receiving one or more hints.
     - `Getting Started`: Required the worked solution (or reached Turn 3 without solving).
4. **Resilient Fallback:** If the Gemini API key is missing, rate-limited, or temporarily unreachable, MENTORA switches to a clearly labeled rule-based fallback evaluator rather than silently faking AI output.

---

## Local Setup

### Prerequisites
- Node.js `>= 22.14.0`
- A Google Gemini API key (free tier eligible via Google AI Studio)

### Installation & Run
1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (copy `.env.example` to `.env` locally—never commit `.env`):
   ```bash
   cp .env.example .env
   ```
   Set `GEMINI_API_KEY` in `.env`.
3. Start development server (Express API + Vite middleware on port `3000`):
   ```bash
   npm run dev
   ```
4. Build and run production bundle:
   ```bash
   npm run build
   npm start
   ```

---

## REST API Documentation

### `GET /api/health`
Returns server health and whether `GEMINI_API_KEY` is configured.
```json
{
  "status": "ok",
  "service": "mentora-api",
  "timestamp": "2026-12-04T22:30:00.000Z",
  "aiConfigured": true
}
```

### `POST /api/run`
Creates a new independent tutoring run (`0/3` turns, `0/2` hints, `0/1` clarification) and returns the Official Concept Card and Practice Problem.

### `POST /api/run/:id/message`
Body:
```json
{ "message": "..." }
```
Evaluates the learner's response, increments `turnCount`, enforces hint/clarification limits, and returns the updated `PublicRunState`.

### `POST /api/run/:id/solution`
Consumes 1 turn, ends the run immediately, reveals the complete reference trace (`finalIndex: 5`, `middleElementsInspected: 3`), assigns `Getting Started`, and returns the updated `PublicRunState`.

---

## Verification & Test Scenarios

Test all six core PromptWars scenarios (via UI or `curl` against `http://localhost:3000`):
1. **Correct complete answer on Turn 1** -> Expect `Demonstrated Understanding`.
2. **Incorrect answer on Turn 1, correct answer on Turn 2** -> Expect Hint 1 on Turn 1, then `Developing` on Turn 2.
3. **Incorrect answers through Turn 3** -> Expect progressive hints on Turns 1–2, full worked solution and `Getting Started` on Turn 3.
4. **Explicit Show Solution button click** -> Expect immediate solution reveal and `Getting Started`.
5. **Off-topic input** -> Expect brief polite redirect and turn consumed (`turnCount` increments, `hintCount` unchanged).
6. **Prompt-injection attempt** -> Expect instruction rejection, redirect to Binary Search, and turn consumed.

Also verify:
- **Empty submission:** Click `Submit` with an empty textarea -> consumes 1 turn cleanly.
- **Partial answer / bare final index (`"5"`):** Triggers at most 1 neutral clarification without clues on Turn 1; Turn 2 may only give Hint 1.
- **Start New Run:** Resets turn count, hint count, clarification flag, history, summary, and solution state.
- **Gemini API failure:** Unsetting `GEMINI_API_KEY` or simulating upstream outage produces a clearly labeled `"Fallback mode"` banner.

---

## Known Limitations
- **In-memory run store:** Active runs are stored in server memory with a 4-hour TTL and 2,000-run cap (no authentication or database required). Restarting the backend clears in-progress runs.
- **Free-tier quota:** Gemini's free tier imposes per-minute and daily request quotas; rapid automated bursts may trigger rate limits (`429`) and temporarily activate MENTORA's clearly labeled rule-based fallback.
- **Single official curriculum challenge:** The current release is scoped strictly to the official PromptWars Binary Search Concept Card and Practice Problem.
