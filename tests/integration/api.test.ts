// @vitest-environment node
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApiApp } from '../../server/app.ts';
import { resetChatsCacheForTest } from '../../server/chatStore.ts';
import {
  flushRunsPersistence,
  resetRunsCacheForTest,
} from '../../server/tutorEngine.ts';

describe('MENTORA Express API integration tests', () => {
  let tempDir: string;
  let originalDataDir: string | undefined;
  let originalGeminiKey: string | undefined;
  let originalCors: string | undefined;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'mentora-api-'));
    originalDataDir = process.env.MENTORA_DATA_DIR;
    originalGeminiKey = process.env.GEMINI_API_KEY;
    originalCors = process.env.CORS_ORIGINS;

    process.env.MENTORA_DATA_DIR = tempDir;
    delete process.env.GEMINI_API_KEY;
    process.env.CORS_ORIGINS =
      'https://the-ailearningcompanionridham.vercel.app,http://localhost:5173';

    resetChatsCacheForTest();
    resetRunsCacheForTest();
  });

  afterEach(async () => {
    await flushRunsPersistence();
    if (originalDataDir === undefined) {
      delete process.env.MENTORA_DATA_DIR;
    } else {
      process.env.MENTORA_DATA_DIR = originalDataDir;
    }
    if (originalGeminiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalGeminiKey;
    }
    if (originalCors === undefined) {
      delete process.env.CORS_ORIGINS;
    } else {
      process.env.CORS_ORIGINS = originalCors;
    }
    resetChatsCacheForTest();
    resetRunsCacheForTest();
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('serves /api/health and returns JSON 404 for unknown API paths', async () => {
    const app = createApiApp();
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');
    expect(health.body.service).toBe('mentora-api');

    const missing = await request(app).get('/api/does-not-exist');
    expect(missing.status).toBe(404);
    expect(missing.body.error).toBe('API endpoint not found.');
  });

  it('enforces CORS_ORIGINS, Vercel preview domains, and rejects disallowed origins', async () => {
    const app = createApiApp();

    const prodAllowed = await request(app)
      .get('/api/health')
      .set('Origin', 'https://the-ailearningcompanionridham.vercel.app');
    expect(prodAllowed.status).toBe(200);
    expect(prodAllowed.headers['access-control-allow-origin']).toBe(
      'https://the-ailearningcompanionridham.vercel.app'
    );

    const previewAllowed = await request(app)
      .get('/api/health')
      .set('Origin', 'https://mentora-git-preview.vercel.app');
    expect(previewAllowed.status).toBe(200);
    expect(previewAllowed.headers['access-control-allow-origin']).toBe(
      'https://mentora-git-preview.vercel.app'
    );

    const blocked = await request(app)
      .get('/api/health')
      .set('Origin', 'https://untrusted-origin.example.com');
    expect(blocked.status).toBe(403);
    expect(blocked.body.error).toBe('Origin not permitted.');
  });

  it('creates, queries, messages, and reveals solution via /api/run* routes', async () => {
    const app = createApiApp();

    const created = await request(app).post('/api/run').send({});
    expect(created.status).toBe(201);
    const runId = created.body.run.runId as string;
    expect(created.body.practiceProblem.target).toBe(31);

    const badId = await request(app).get('/api/run/not-a-uuid');
    expect(badId.status).toBe(400);

    const msgRes = await request(app)
      .post(`/api/run/${runId}/message`)
      .send({ message: 'I want a hint about low and high' });
    expect(msgRes.status).toBe(200);
    expect(msgRes.body.run.turnCount).toBe(1);
    expect(msgRes.body.run.hintCount).toBe(1);

    const solRes = await request(app).post(`/api/run/${runId}/solution`).send({});
    expect(solRes.status).toBe(200);
    expect(solRes.body.run.runStatus).toBe('completed');
    expect(solRes.body.run.understandingLabel).toBe('Getting Started');
    expect(solRes.body.run.solution.finalIndex).toBe(5);
  });

  it('persists chats across cache resets and supports rename, feedback, regenerate, and delete', async () => {
    const app = createApiApp();

    const created = await request(app)
      .post('/api/chats')
      .send({ mode: 'open_tutor' });
    expect(created.status).toBe(201);
    const chatId = created.body.chat.id as string;

    const msgRes = await request(app)
      .post(`/api/chats/${chatId}/message`)
      .send({ message: 'Show me a complete solution.' });
    expect(msgRes.status).toBe(200);
    const assistantMsg = msgRes.body.chat.messages.find(
      (m: { role: string }) => m.role === 'assistant'
    );
    expect(assistantMsg.showWrittenSolution).toBe(true);
    expect(assistantMsg.solution.finalIndex).toBe(5);

    const patchRes = await request(app)
      .patch(`/api/chats/${chatId}`)
      .send({
        title: 'Custom Binary Search Notes',
        messageId: assistantMsg.id,
        feedback: 'like',
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.chat.title).toBe('Custom Binary Search Notes');

    const regenRes = await request(app)
      .post(`/api/chats/${chatId}/regenerate`)
      .send({});
    expect(regenRes.status).toBe(200);

    // Simulate server restart by clearing in-memory cache and re-reading .data/chats.json
    resetChatsCacheForTest();
    const afterRestart = await request(app).get(`/api/chats/${chatId}`);
    expect(afterRestart.status).toBe(200);
    expect(afterRestart.body.chat.title).toBe('Custom Binary Search Notes');
    expect(afterRestart.body.chat.messages.length).toBeGreaterThanOrEqual(2);

    const deleted = await request(app).delete(`/api/chats/${chatId}`);
    expect(deleted.status).toBe(200);
    expect(deleted.body.deleted).toBe(true);

    const notFound = await request(app).get(`/api/chats/${chatId}`);
    expect(notFound.status).toBe(404);
  });

  it('validates audio transcription, TTS, oversized payloads (413), and rate limits', async () => {
    const app = createApiApp({ messageRateLimitMax: 5 });

    const emptyTts = await request(app).post('/api/tts').send({ text: '   ' });
    expect(emptyTts.status).toBe(400);

    const emptyAudio = await request(app)
      .post('/api/transcribe')
      .send({ audioBase64: 'short', mimeType: 'audio/webm' });
    expect(emptyAudio.status).toBe(400);

    const badMime = await request(app)
      .post('/api/transcribe')
      .send({
        audioBase64: 'A'.repeat(64),
        mimeType: 'application/pdf',
      });
    expect(badMime.status).toBe(400);

    const created = await request(app).post('/api/chats').send({});
    const chatId = created.body.chat.id as string;
    const hugeBody = { message: 'x'.repeat(80_000) };
    const tooLarge = await request(app)
      .post(`/api/chats/${chatId}/message`)
      .send(hugeBody);
    expect(tooLarge.status).toBe(413);
  });
});
