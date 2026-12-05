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

describe('End-to-End Learner Workflow (API + Persistence)', () => {
  let tempDir: string;
  let originalDataDir: string | undefined;
  let originalGeminiKey: string | undefined;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'mentora-e2e-'));
    originalDataDir = process.env.MENTORA_DATA_DIR;
    originalGeminiKey = process.env.GEMINI_API_KEY;
    process.env.MENTORA_DATA_DIR = tempDir;
    delete process.env.GEMINI_API_KEY;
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
    resetChatsCacheForTest();
    resetRunsCacheForTest();
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('completes a realistic multi-turn learner workflow and preserves conversation after refresh', async () => {
    const app = createApiApp();

    // 1. Verify backend health
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);

    // 2. Start a new conversation
    const created = await request(app)
      .post('/api/chats')
      .send({ mode: 'open_tutor' });
    expect(created.status).toBe(201);
    const chatId = created.body.chat.id as string;

    // 3 & 4. Ask a binary search question and receive explanation
    const explainRes = await request(app)
      .post(`/api/chats/${chatId}/message`)
      .send({ message: 'Explain Binary Search.' });
    expect(explainRes.status).toBe(200);
    expect(explainRes.body.chat.messages).toHaveLength(2);
    expect(explainRes.body.chat.messages[1].content).toMatch(/O\(log n\)/i);

    // 5. Request a programming solution
    const solutionRes = await request(app)
      .post(`/api/chats/${chatId}/message`)
      .send({ message: 'Show me a complete solution.' });
    expect(solutionRes.status).toBe(200);
    const solAssistant =
      solutionRes.body.chat.messages[solutionRes.body.chat.messages.length - 1];
    expect(solAssistant.showWrittenSolution).toBe(true);
    expect(solAssistant.solution.finalIndex).toBe(5);
    expect(solAssistant.content).toContain('Python');

    // 6. Request the video explanation
    const videoRes = await request(app)
      .post(`/api/chats/${chatId}/message`)
      .send({ message: 'Give me a video explanation.' });
    expect(videoRes.status).toBe(200);
    const vidAssistant =
      videoRes.body.chat.messages[videoRes.body.chat.messages.length - 1];
    expect(vidAssistant.showVideo).toBe(true);

    // 7 & 8. Simulate browser reload / server restart and verify persistence
    resetChatsCacheForTest();
    const listAfterRefresh = await request(app).get('/api/chats');
    expect(listAfterRefresh.status).toBe(200);
    expect(
      listAfterRefresh.body.chats.some((c: { id: string }) => c.id === chatId)
    ).toBe(true);

    const chatAfterRefresh = await request(app).get(`/api/chats/${chatId}`);
    expect(chatAfterRefresh.status).toBe(200);
    expect(chatAfterRefresh.body.chat.messages).toHaveLength(6);
  });
});
