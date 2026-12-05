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
import {
  createChat,
  deleteChat,
  getChat,
  listChats,
  regenerateChatResponse,
  sendChatMessage,
  triggerChatSolution,
  updateChat,
} from './server/chatStore.ts';
import {
  synthesizeSpeechWithGemini,
  transcribeAudioWithGemini,
} from './server/geminiService.ts';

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
  const singleEnvOrigins = [process.env.APP_URL, process.env.FRONTEND_URL];
  const listEnvOrigins = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  for (const rawOrigin of [...singleEnvOrigins, ...listEnvOrigins]) {
    if (rawOrigin && rawOrigin.trim()) {
      try {
        origins.add(new URL(rawOrigin.trim()).origin);
      } catch {
        // Ignore malformed URL env entries
      }
    }
  }
  return origins;
}

function resolvePort(isProd: boolean): number {
  if (isProd) {
    return Number(process.env.PORT) || 3000;
  }
  if (process.env.DEFAULT_APP_PORT) {
    return Number(process.env.DEFAULT_APP_PORT) || 3000;
  }
  if (process.env.PORT && process.env.PORT !== process.env.NGINX_PORT) {
    return Number(process.env.PORT) || 3000;
  }
  return 3000;
}

async function handleMessageSubmission(
  runId: string,
  message: unknown,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!UUID_REGEX.test(runId)) {
      res.status(400).json({ error: 'Invalid run identifier.' });
      return;
    }

    if (typeof message !== 'string') {
      res.status(400).json({
        error: 'Request body must include a string "message" field.',
      });
      return;
    }

    if (message.length > 2000) {
      res.status(400).json({
        error:
          'Response exceeds the 2,000-character limit. Please keep your explanation concise.',
      });
      return;
    }

    const result = await submitLearnerMessage(runId, message);
    if (result.error || !result.data) {
      res
        .status(result.status)
        .json({ error: result.error ?? 'Unable to process message.' });
      return;
    }

    res.json({ run: result.data });
  } catch (err) {
    next(err);
  }
}

function handleSolutionRequest(runId: string, res: Response): void {
  if (!UUID_REGEX.test(runId)) {
    res.status(400).json({ error: 'Invalid run identifier.' });
    return;
  }

  const result = revealSolution(runId);
  if (result.error || !result.data) {
    res
      .status(result.status)
      .json({ error: result.error ?? 'Unable to reveal solution.' });
    return;
  }

  res.json({ run: result.data });
}

async function startServer(): Promise<void> {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';
  const port = resolvePort(isProd);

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
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
    })(req, res, next);
  });

  const standardJsonParser = express.json({ limit: '64kb' });
  const audioJsonParser = express.json({ limit: '4mb' });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/api/transcribe') {
      audioJsonParser(req, res, next);
    } else {
      standardJsonParser(req, res, next);
    }
  });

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
      error:
        'Message rate limit reached. Please pause briefly before submitting again.',
    },
  });

  // Dedicated /api router isolated from Vite / static middleware
  const apiRouter = express.Router();
  apiRouter.use(apiLimiter);

  apiRouter.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'mentora-api',
      timestamp: new Date().toISOString(),
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  apiRouter.post('/run', (_req: Request, res: Response) => {
    const runState = createRun();
    res.status(201).json({
      run: runState,
      conceptCard: OFFICIAL_CONCEPT_CARD,
      practiceProblem: OFFICIAL_PRACTICE_PROBLEM,
    });
  });

  apiRouter.get('/run/:id', (req: Request, res: Response) => {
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

  // Standard REST route: POST /api/run/:id/message
  apiRouter.post(
    '/run/:id/message',
    messageLimiter,
    async (req: Request, res: Response, next: NextFunction) => {
      const runId = String(req.params.id ?? '');
      const body = req.body as Record<string, unknown> | undefined;
      await handleMessageSubmission(runId, body?.message, res, next);
    }
  );

  // Flat fallback route: POST /api/message ({ runId, message })
  apiRouter.post(
    '/message',
    messageLimiter,
    async (req: Request, res: Response, next: NextFunction) => {
      const body = req.body as Record<string, unknown> | undefined;
      const runId = typeof body?.runId === 'string' ? body.runId : '';
      await handleMessageSubmission(runId, body?.message, res, next);
    }
  );

  // Standard REST route: POST /api/run/:id/solution
  apiRouter.post('/run/:id/solution', (req: Request, res: Response) => {
    const runId = String(req.params.id ?? '');
    handleSolutionRequest(runId, res);
  });

  // Flat fallback route: POST /api/solution ({ runId })
  apiRouter.post('/solution', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    const runId = typeof body?.runId === 'string' ? body.runId : '';
    handleSolutionRequest(runId, res);
  });

  // ChatGPT-style conversation history & AI Tutor routes
  apiRouter.get(
    '/chats',
    async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const chats = await listChats();
        res.json({ chats });
      } catch (err) {
        next(err);
      }
    }
  );

  apiRouter.post(
    '/chats',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const body = req.body as Record<string, unknown> | undefined;
        const mode =
          body?.mode === 'socratic_challenge'
            ? 'socratic_challenge'
            : 'open_tutor';
        const title =
          typeof body?.title === 'string' ? body.title.slice(0, 80) : undefined;
        const chat = await createChat(mode, title);
        res.status(201).json({ chat });
      } catch (err) {
        next(err);
      }
    }
  );

  apiRouter.get(
    '/chats/:id',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const chatId = String(req.params.id ?? '');
        if (!UUID_REGEX.test(chatId)) {
          res.status(400).json({ error: 'Invalid chat identifier.' });
          return;
        }
        const chat = await getChat(chatId);
        if (!chat) {
          res.status(404).json({ error: 'Conversation not found.' });
          return;
        }
        res.json({ chat });
      } catch (err) {
        next(err);
      }
    }
  );

  apiRouter.patch(
    '/chats/:id',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const chatId = String(req.params.id ?? '');
        if (!UUID_REGEX.test(chatId)) {
          res.status(400).json({ error: 'Invalid chat identifier.' });
          return;
        }
        const body = req.body as Record<string, unknown> | undefined;
        const title =
          typeof body?.title === 'string' ? body.title : undefined;
        const messageId =
          typeof body?.messageId === 'string' ? body.messageId : undefined;
        const feedback =
          body?.feedback === 'like' ||
          body?.feedback === 'dislike' ||
          body?.feedback === null
            ? body.feedback
            : undefined;

        const chat = await updateChat(chatId, { title, messageId, feedback });
        if (!chat) {
          res.status(404).json({ error: 'Conversation not found.' });
          return;
        }
        res.json({ chat });
      } catch (err) {
        next(err);
      }
    }
  );

  apiRouter.delete(
    '/chats/:id',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const chatId = String(req.params.id ?? '');
        if (!UUID_REGEX.test(chatId)) {
          res.status(400).json({ error: 'Invalid chat identifier.' });
          return;
        }
        const deleted = await deleteChat(chatId);
        if (!deleted) {
          res.status(404).json({ error: 'Conversation not found.' });
          return;
        }
        res.json({ deleted: true });
      } catch (err) {
        next(err);
      }
    }
  );

  apiRouter.post(
    '/chats/:id/message',
    messageLimiter,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const chatId = String(req.params.id ?? '');
        if (!UUID_REGEX.test(chatId)) {
          res.status(400).json({ error: 'Invalid chat identifier.' });
          return;
        }
        const body = req.body as Record<string, unknown> | undefined;
        const message = typeof body?.message === 'string' ? body.message : '';
        if (message.length > 4000) {
          res.status(400).json({
            error: 'Message exceeds the 4,000-character limit.',
          });
          return;
        }

        let attachment: { name: string; size: number; content: string } | null =
          null;
        if (body?.attachment && typeof body.attachment === 'object') {
          const rawAtt = body.attachment as Record<string, unknown>;
          if (
            typeof rawAtt.name === 'string' &&
            typeof rawAtt.content === 'string'
          ) {
            if (rawAtt.content.length > 32768) {
              res.status(400).json({
                error: 'Attached file exceeds the 32KB text limit.',
              });
              return;
            }
            attachment = {
              name: rawAtt.name.slice(0, 120),
              size:
                typeof rawAtt.size === 'number'
                  ? rawAtt.size
                  : rawAtt.content.length,
              content: rawAtt.content,
            };
          }
        }

        const result = await sendChatMessage(chatId, message, attachment);
        if (result.error || !result.chat) {
          res
            .status(result.status)
            .json({ error: result.error ?? 'Unable to process chat message.' });
          return;
        }
        res.json({ chat: result.chat });
      } catch (err) {
        next(err);
      }
    }
  );

  apiRouter.post(
    '/chats/:id/regenerate',
    messageLimiter,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const chatId = String(req.params.id ?? '');
        if (!UUID_REGEX.test(chatId)) {
          res.status(400).json({ error: 'Invalid chat identifier.' });
          return;
        }
        const result = await regenerateChatResponse(chatId);
        if (result.error || !result.chat) {
          res
            .status(result.status)
            .json({ error: result.error ?? 'Unable to regenerate response.' });
          return;
        }
        res.json({ chat: result.chat });
      } catch (err) {
        next(err);
      }
    }
  );

  apiRouter.post(
    '/chats/:id/solution',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const chatId = String(req.params.id ?? '');
        if (!UUID_REGEX.test(chatId)) {
          res.status(400).json({ error: 'Invalid chat identifier.' });
          return;
        }
        const result = await triggerChatSolution(chatId);
        if (result.error || !result.chat) {
          res
            .status(result.status)
            .json({ error: result.error ?? 'Unable to reveal solution.' });
          return;
        }
        res.json({ chat: result.chat });
      } catch (err) {
        next(err);
      }
    }
  );

  // Voice-to-Code endpoints: Gemini Audio Transcription & Text-to-Speech
  const ALLOWED_AUDIO_MIMES = new Set([
    'audio/webm',
    'audio/mp4',
    'audio/mpeg',
    'audio/mp3',
    'audio/wav',
    'audio/ogg',
  ]);

  apiRouter.post(
    '/transcribe',
    messageLimiter,
    async (req: Request, res: Response) => {
      try {
        const body = req.body as Record<string, unknown> | undefined;
        const audioBase64 =
          typeof body?.audioBase64 === 'string' ? body.audioBase64.trim() : '';
        const rawMime =
          typeof body?.mimeType === 'string' ? body.mimeType : 'audio/webm';
        const baseMime = rawMime.split(';')[0].trim().toLowerCase();

        if (!audioBase64 || audioBase64.length < 32) {
          res.status(400).json({ error: 'Audio recording is empty.' });
          return;
        }
        if (audioBase64.length > 3_800_000) {
          res.status(413).json({
            error: 'Audio recording is too long. Please keep clips under 45 seconds.',
          });
          return;
        }
        if (!ALLOWED_AUDIO_MIMES.has(baseMime)) {
          res.status(400).json({ error: 'Unsupported audio format.' });
          return;
        }

        const transcript = await transcribeAudioWithGemini(
          audioBase64,
          baseMime
        );
        res.json({ transcript });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error('[transcribe error]', message);
        if (message.includes('GEMINI_API_KEY_MISSING')) {
          res.status(500).json({
            error:
              'Server audio transcription is unavailable because GEMINI_API_KEY is not configured.',
          });
          return;
        }
        if (message.includes('GEMINI_TIMEOUT')) {
          res.status(408).json({
            error: 'Audio transcription timed out. Please try a shorter clip.',
          });
          return;
        }
        res.status(422).json({
          error: 'Unable to transcribe audio right now. Please try again.',
        });
      }
    }
  );

  apiRouter.post(
    '/tts',
    messageLimiter,
    async (req: Request, res: Response) => {
      try {
        const body = req.body as Record<string, unknown> | undefined;
        const text = typeof body?.text === 'string' ? body.text.trim() : '';
        if (!text) {
          res.status(400).json({ error: 'Text is required for speech output.' });
          return;
        }
        if (text.length > 4000) {
          res.status(400).json({ error: 'Speech text exceeds 4,000 characters.' });
          return;
        }

        const audioResult = await synthesizeSpeechWithGemini(text);
        res.json(audioResult);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error('[tts error]', message);
        if (message.includes('GEMINI_API_KEY_MISSING')) {
          res.status(500).json({
            error: 'Server TTS requires GEMINI_API_KEY.',
          });
          return;
        }
        res.status(422).json({
          error: 'Gemini voice synthesis unavailable; falling back to browser voice.',
        });
      }
    }
  );

  // Explicit JSON 404 inside /api router so /api/* never leaks to Vite/HTML
  apiRouter.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Explicit JSON error handler inside /api router
  apiRouter.use(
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

  app.use('/api', apiRouter);

  // Root-level CORS / JSON error handler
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
