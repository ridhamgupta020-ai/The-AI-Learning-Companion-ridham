import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import {
  OFFICIAL_CONCEPT_CARD,
  OFFICIAL_PRACTICE_PROBLEM,
} from './src/shared/binarySearchData.ts';
import {
  createRun,
  getRun,
  revealSolution,
  submitLearnerMessage,
} from './server/tutorEngine.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function buildAllowedOrigins(): Set<string> {
  const origins = new Set<string>([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5173',
  ]);
  for (const envVar of [process.env.APP_URL, process.env.FRONTEND_URL]) {
    if (envVar && envVar.trim()) {
      try {
        origins.add(new URL(envVar.trim()).origin);
      } catch {
        // Ignore malformed URL env entries
      }
    }
  }
  return origins;
}

async function startServer(): Promise<void> {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  // Required behind Render / Cloud Run proxies for accurate rate limiting
  app.set('trust proxy', 1);

  // Security headers compatible with iframe embedding and Vite assets
  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginEmbedderPolicy: false,
    })
  );

  const allowedOrigins = buildAllowedOrigins();
  app.use((req: Request, res: Response, next: NextFunction) => {
    const requestHost = (
      (req.headers['x-forwarded-host'] as string | undefined) ||
      req.headers.host ||
      ''
    )
      .split(',')[0]
      .trim()
      .toLowerCase();

    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        try {
          const parsedOrigin = new URL(origin);
          if (requestHost && parsedOrigin.host.toLowerCase() === requestHost) {
            callback(null, true);
            return;
          }
        } catch {
          // Ignore malformed origin
        }
        if (
          /^https:\/\/([a-z0-9-]+\.)+(vercel\.app|onrender\.com|run\.app)$/i.test(
            origin
          )
        ) {
          callback(null, true);
          return;
        }
        callback(new Error('Origin not allowed by CORS'));
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
    })(req, res, next);
  });

  app.use(express.json({ limit: '16kb' }));

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Too many requests from this IP. Please wait a moment and try again.',
    },
  });

  const messageLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Message rate limit reached. Please pause briefly before submitting again.',
    },
  });

  app.use('/api', apiLimiter);

  // Health check endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'mentora-api',
      timestamp: new Date().toISOString(),
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  // Create a new independent tutoring run
  app.post('/api/run', (_req: Request, res: Response) => {
    const runState = createRun();
    res.status(201).json({
      run: runState,
      conceptCard: OFFICIAL_CONCEPT_CARD,
      practiceProblem: OFFICIAL_PRACTICE_PROBLEM,
    });
  });

  // Fetch existing run state
  app.get('/api/run/:id', (req: Request, res: Response) => {
    const runId = String(req.params.id ?? '');
    if (!UUID_REGEX.test(runId)) {
      res.status(400).json({ error: 'Invalid run identifier.' });
      return;
    }
    const runState = getRun(runId);
    if (!runState) {
      res.status(404).json({ error: 'Learning run not found.' });
      return;
    }
    res.json({ run: runState });
  });

  // Submit a learner response (consumes 1 turn, max 3)
  app.post(
    '/api/run/:id/message',
    messageLimiter,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const runId = String(req.params.id ?? '');
        if (!UUID_REGEX.test(runId)) {
          res.status(400).json({ error: 'Invalid run identifier.' });
          return;
        }

        const body = req.body as Record<string, unknown> | undefined;
        if (!body || typeof body.message !== 'string') {
          res.status(400).json({
            error: 'Request body must include a string "message" field.',
          });
          return;
        }

        if (body.message.length > 2000) {
          res.status(400).json({
            error: 'Response exceeds the 2,000-character limit. Please keep your explanation concise.',
          });
          return;
        }

        const result = await submitLearnerMessage(runId, body.message);
        if (result.error || !result.data) {
          res.status(result.status).json({ error: result.error ?? 'Unable to process message.' });
          return;
        }

        res.json({ run: result.data });
      } catch (err) {
        next(err);
      }
    }
  );

  // Reveal complete worked solution immediately (consumes 1 turn, ends run)
  app.post('/api/run/:id/solution', (req: Request, res: Response) => {
    const runId = String(req.params.id ?? '');
    if (!UUID_REGEX.test(runId)) {
      res.status(400).json({ error: 'Invalid run identifier.' });
      return;
    }

    const result = revealSolution(runId);
    if (result.error || !result.data) {
      res.status(result.status).json({ error: result.error ?? 'Unable to reveal solution.' });
      return;
    }

    res.json({ run: result.data });
  });

  // Reject unknown API routes with JSON 404
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // JSON & CORS error handler
  app.use(
    (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
      const message =
        err instanceof Error ? err.message : 'Unexpected server error.';
      if (message.includes('CORS')) {
        res.status(403).json({ error: 'Origin not permitted.' });
        return;
      }
      if (err instanceof SyntaxError) {
        res.status(400).json({ error: 'Invalid JSON request payload.' });
        return;
      }
      res.status(500).json({ error: 'Internal server error.' });
    }
  );

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`MENTORA server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MENTORA server:', err);
  process.exit(1);
});
