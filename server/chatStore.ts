import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  OFFICIAL_CONCEPT_CARD,
  OFFICIAL_PRACTICE_PROBLEM,
  OFFICIAL_REFERENCE_SOLUTION,
  type ChatAttachment,
  type ChatMessage,
  type ChatMode,
  type ChatSession,
  type FeedbackRating,
  type PublicRunState,
} from '../src/shared/binarySearchData.ts';
import { askOpenTutorWithGemini } from './geminiService.ts';
import {
  createRun,
  getRun,
  revealSolution,
  submitLearnerMessage,
} from './tutorEngine.ts';

const MAX_STORED_CHATS = 100;

const chats = new Map<string, ChatSession>();
let hydratedDir: string | null = null;
let persistChain: Promise<void> = Promise.resolve();

function resolveDataDir(): string {
  const override = process.env.MENTORA_DATA_DIR?.trim();
  return override ? path.resolve(override) : path.resolve(process.cwd(), '.data');
}

function resolveChatsFile(): string {
  return path.join(resolveDataDir(), 'chats.json');
}

async function ensureHydrated(): Promise<void> {
  const dir = resolveDataDir();
  if (hydratedDir === dir) return;
  hydratedDir = dir;
  chats.clear();
  try {
    const raw = await fs.readFile(resolveChatsFile(), 'utf8');
    const parsed = JSON.parse(raw) as ChatSession[];
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (item && typeof item.id === 'string') {
          chats.set(item.id, item);
        }
      }
    }
  } catch {
    // Fresh start or read-only filesystem; run cleanly in memory
  }
}

async function persistChats(): Promise<void> {
  const targetDir = resolveDataDir();
  const targetFile = path.join(targetDir, 'chats.json');
  const ordered = Array.from(chats.values())
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, MAX_STORED_CHATS);

  persistChain = persistChain
    .then(async () => {
      await fs.mkdir(targetDir, { recursive: true });
      const tmpFile = `${targetFile}.tmp`;
      await fs.writeFile(tmpFile, JSON.stringify(ordered, null, 2), 'utf8');
      await fs.rename(tmpFile, targetFile);
    })
    .catch(() => {
      // Non-fatal in read-only or ephemeral environments
    });

  await persistChain;
}

export function resetChatsCacheForTest(): void {
  hydratedDir = null;
  chats.clear();
}

function nowIso(): string {
  return new Date().toISOString();
}

function deriveTitle(text: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Binary Search Session';
  return cleaned.length > 42 ? `${cleaned.slice(0, 42).trim()}...` : cleaned;
}

function buildOpenTutorFallback(userMessage: string): {
  reply: string;
  showVisualizer: boolean;
  showVideo: boolean;
  showWrittenSolution: boolean;
  suggestedTitle: string;
} {
  const lower = userMessage.toLowerCase();
  const wantsVideo = /video|watch|animation|animate|visual walkthrough/i.test(lower);
  const wantsSolution =
    /solution|code|java|python|c\+\+|cpp|javascript|js|implement/i.test(lower);
  const wantsExample = /example|trace|31|23|38|step/i.test(lower);

  if (wantsVideo) {
    return {
      reply:
        'Here is the interactive **Watch the Video Explanation** walkthrough for Binary Search on `[3, 8, 12, 17, 23, 31, 38, 42, 56]` with target `31`. Use Play, Pause, Captions, and the clickable transcript chapters below.',
      showVisualizer: false,
      showVideo: true,
      showWrittenSolution: false,
      suggestedTitle: 'Binary Search Video Walkthrough',
    };
  }

  if (wantsSolution) {
    return {
      reply: `Here is a complete Binary Search solution with implementations in **Python**, **Java**, **C++**, and **JavaScript**, plus the trace on \`[${OFFICIAL_PRACTICE_PROBLEM.array.join(
        ', '
      )}]\` for target \`${OFFICIAL_PRACTICE_PROBLEM.target}\`.

### Complexity
- **Time Complexity:** \`O(log n)\` — halves the remaining search space each step.
- **Space Complexity:** \`O(1)\` — iterative \`low\`, \`high\`, and \`mid\` pointers only.

### Python
\`\`\`python
def binary_search(arr: list[int], target: int) -> int:
    low, high = 0, len(arr) - 1
    while low <= high:
        mid = low + (high - low) // 2
        if arr[mid] == target:
            return mid
        if arr[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return -1
\`\`\`

### Java
\`\`\`java
public static int binarySearch(int[] arr, int target) {
    int low = 0, high = arr.length - 1;
    while (low <= high) {
        int mid = low + (high - low) / 2;
        if (arr[mid] == target) return mid;
        if (arr[mid] < target) low = mid + 1;
        else high = mid - 1;
    }
    return -1;
}
\`\`\`

### C++
\`\`\`cpp
int binarySearch(const vector<int>& arr, int target) {
    int low = 0, high = static_cast<int>(arr.size()) - 1;
    while (low <= high) {
        int mid = low + (high - low) / 2;
        if (arr[mid] == target) return mid;
        if (arr[mid] < target) low = mid + 1;
        else high = mid - 1;
    }
    return -1;
}
\`\`\`

### JavaScript
\`\`\`javascript
function binarySearch(arr, target) {
  let low = 0;
  let high = arr.length - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (arr[mid] === target) return mid;
    if (arr[mid] < target) low = mid + 1;
    else high = mid - 1;
  }
  return -1;
}
\`\`\`

### Example Input & Output
- **Input:** \`arr = [3, 8, 12, 17, 23, 31, 38, 42, 56]\`, \`target = 31\`
- **Output:** \`5\` (3 middle inspections: \`23\` -> \`38\` -> \`31\`)`,
      showVisualizer: true,
      showVideo: false,
      showWrittenSolution: true,
      suggestedTitle: 'Binary Search Complete Solution',
    };
  }

  return {
    reply: `**Binary Search** locates a target in an ascending **sorted** array by halving the search interval on every comparison.

### How It Works
1. Initialise \`low = 0\` and \`high = array.length - 1\`.
2. Compute \`mid = Math.floor((low + high) / 2)\`.
3. Compare \`array[mid]\` with \`target\`:
   - If \`array[mid] === target\`, return \`mid\`.
   - If \`array[mid] < target\`, discard the left half by setting \`low = mid + 1\`.
   - If \`array[mid] > target\`, discard the right half by setting \`high = mid - 1\`.
4. Repeat while \`low <= high\`; if \`low > high\`, the target is absent.

### Key Properties
- **Prerequisite:** ${OFFICIAL_CONCEPT_CARD.importantNotes[0]}
- **Time Complexity:** \`O(log n)\`
- **Iterative Space Complexity:** \`O(1)\`

You can explore the interactive trace below or ask for implementations in Python, Java, C++, or JavaScript.`,
    showVisualizer: wantsExample || true,
    showVideo: false,
    showWrittenSolution: false,
    suggestedTitle: deriveTitle(userMessage),
  };
}

export async function listChats(): Promise<ChatSession[]> {
  await ensureHydrated();
  return Array.from(chats.values()).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
}

export async function getChat(chatId: string): Promise<ChatSession | null> {
  await ensureHydrated();
  const chat = chats.get(chatId);
  if (!chat) return null;
  if (chat.linkedRunId) {
    const liveRun = getRun(chat.linkedRunId);
    if (liveRun) {
      chat.runState = liveRun;
    }
  }
  return chat;
}

export async function createChat(
  mode: ChatMode = 'open_tutor',
  title?: string
): Promise<ChatSession> {
  await ensureHydrated();
  const id = crypto.randomUUID();
  const timestamp = nowIso();

  let linkedRunId: string | null = null;
  let runState: PublicRunState | null = null;
  const messages: ChatMessage[] = [];

  if (mode === 'socratic_challenge') {
    runState = createRun();
    linkedRunId = runState.runId;
    const firstPrompt = runState.conversationHistory[0];
    messages.push({
      id: firstPrompt?.id ?? crypto.randomUUID(),
      role: 'assistant',
      content: `${
        firstPrompt?.content ??
        'Explain how Binary Search finds target 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56].'
      }\n\n*3-Turn Assessed Mode: Submit up to 3 responses (maximum 2 progressive hints, 1 clarification) or click View Solution anytime.*`,
      createdAt: timestamp,
      turnNumber: 0,
      action: 'prompt',
      showVisualizer: true,
    });
  }

  const session: ChatSession = {
    id,
    title:
      title?.trim() ||
      (mode === 'socratic_challenge'
        ? '3-Turn Binary Search Challenge'
        : 'New Binary Search Chat'),
    mode,
    createdAt: timestamp,
    updatedAt: timestamp,
    messages,
    linkedRunId,
    runState,
  };

  chats.set(id, session);
  await persistChats();
  return session;
}

export async function updateChat(
  chatId: string,
  updates: {
    title?: string;
    messageId?: string;
    feedback?: FeedbackRating;
  }
): Promise<ChatSession | null> {
  await ensureHydrated();
  const chat = chats.get(chatId);
  if (!chat) return null;

  if (typeof updates.title === 'string') {
    const trimmed = updates.title.trim().slice(0, 80);
    if (trimmed) {
      chat.title = trimmed;
    }
  }

  if (updates.messageId) {
    const targetMsg = chat.messages.find((m) => m.id === updates.messageId);
    if (targetMsg && targetMsg.role === 'assistant') {
      targetMsg.feedback = updates.feedback ?? null;
    }
  }

  chat.updatedAt = nowIso();
  await persistChats();
  return chat;
}

export async function deleteChat(chatId: string): Promise<boolean> {
  await ensureHydrated();
  const existed = chats.delete(chatId);
  if (existed) {
    await persistChats();
  }
  return existed;
}

export async function sendChatMessage(
  chatId: string,
  rawMessage: string,
  attachment?: ChatAttachment | null
): Promise<{ status: number; chat?: ChatSession; error?: string }> {
  await ensureHydrated();
  const chat = chats.get(chatId);
  if (!chat) {
    return { status: 404, error: 'Conversation not found.' };
  }

  const trimmed = rawMessage.trim();

  // Route active Socratic challenge turns strictly through the PromptWars engine
  if (
    chat.mode === 'socratic_challenge' &&
    chat.linkedRunId &&
    chat.runState?.runStatus === 'active'
  ) {
    const liveRun = getRun(chat.linkedRunId);
    if (!liveRun) {
      return {
        status: 404,
        error: 'Active challenge run expired on server restart. Start a new chat or challenge.',
      };
    }

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: trimmed || '(Empty response submitted)',
      createdAt: nowIso(),
      attachment: attachment
        ? { name: attachment.name, size: attachment.size }
        : undefined,
    };
    chat.messages.push(userMsg);

    const combinedInput = attachment
      ? `${rawMessage}\n\n[Attached file ${attachment.name}]:\n${attachment.content.slice(0, 1400)}`
      : rawMessage;

    const result = await submitLearnerMessage(chat.linkedRunId, combinedInput);
    if (result.error || !result.data) {
      chat.messages.pop();
      return { status: result.status, error: result.error };
    }

    chat.runState = result.data;
    const latestTutor =
      result.data.conversationHistory[result.data.conversationHistory.length - 1];

    const assistantMsg: ChatMessage = {
      id: latestTutor?.id ?? crypto.randomUUID(),
      role: 'assistant',
      content: latestTutor?.content ?? 'Response recorded.',
      createdAt: nowIso(),
      feedback: null,
      turnNumber: latestTutor?.turnNumber,
      action: latestTutor?.action,
      hintNumber: latestTutor?.hintNumber,
      isFallback: latestTutor?.isFallback,
      fallbackNotice: latestTutor?.fallbackNotice,
      summary: result.data.summary,
      solution: result.data.solution,
      showVisualizer: Boolean(result.data.solution),
      showWrittenSolution: Boolean(result.data.solution),
      showVideo: Boolean(result.data.solution),
    };

    chat.messages.push(assistantMsg);
    chat.updatedAt = nowIso();
    await persistChats();
    return { status: 200, chat };
  }

  // Open Binary Search AI Tutor (or follow-up questions after Socratic run completes)
  if (trimmed.length === 0 && !attachment) {
    return {
      status: 400,
      error: 'Please enter a question about Binary Search or attach a file.',
    };
  }

  const userMsg: ChatMessage = {
    id: crypto.randomUUID(),
    role: 'user',
    content: trimmed || `Uploaded ${attachment?.name ?? 'file'}`,
    createdAt: nowIso(),
    attachment: attachment
      ? { name: attachment.name, size: attachment.size }
      : undefined,
  };

  const historySnapshot = chat.messages.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  chat.messages.push(userMsg);

  const assistantMsg = await generateOpenAssistantMessage(
    trimmed || `Explain or review Binary Search in ${attachment?.name}`,
    attachment,
    historySnapshot,
    chat.runState?.externalVideoUrl
  );

  if (chat.messages.length === 1 || chat.title === 'New Binary Search Chat') {
    chat.title = assistantMsg.suggestedTitle || deriveTitle(trimmed);
  }

  chat.messages.push(assistantMsg.message);
  chat.updatedAt = nowIso();
  await persistChats();
  return { status: 200, chat };
}

async function generateOpenAssistantMessage(
  prompt: string,
  attachment: ChatAttachment | null | undefined,
  history: Array<{ role: 'user' | 'assistant'; content: string }>,
  externalVideoUrl?: string | null
): Promise<{ message: ChatMessage; suggestedTitle: string }> {
  let isFallback = false;
  let fallbackNotice: string | undefined;
  let result: {
    reply: string;
    showVisualizer: boolean;
    showVideo: boolean;
    showWrittenSolution: boolean;
    suggestedTitle: string;
  };

  const lower = prompt.toLowerCase();
  const explicitVideoRequest =
    /video explanation|watch the video|video walkthrough/i.test(lower);
  const explicitCompleteSolution =
    /complete solution|show me a complete solution/i.test(lower);

  try {
    result = await askOpenTutorWithGemini({
      userMessage: prompt,
      attachment: attachment
        ? { name: attachment.name, content: attachment.content }
        : null,
      history,
    });
  } catch (err) {
    isFallback = true;
    const reason = err instanceof Error ? err.message : 'AI service error';
    fallbackNotice = reason.includes('GEMINI_API_KEY_MISSING')
      ? 'Fallback mode: Gemini API key is not configured on the server; built-in Binary Search guide was used.'
      : 'Fallback mode: Gemini AI service was temporarily unavailable; built-in Binary Search guide was used.';
    result = buildOpenTutorFallback(prompt);
  }

  const showVideo = result.showVideo || explicitVideoRequest;
  const showWrittenSolution =
    result.showWrittenSolution || explicitCompleteSolution;

  return {
    suggestedTitle: result.suggestedTitle,
    message: {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: result.reply,
      createdAt: nowIso(),
      feedback: null,
      showVisualizer: result.showVisualizer || showWrittenSolution,
      showVideo,
      showWrittenSolution,
      solution:
        showWrittenSolution || result.showVisualizer
          ? {
              ...OFFICIAL_REFERENCE_SOLUTION,
            }
          : null,
      isFallback,
      fallbackNotice,
      ...(externalVideoUrl ? {} : {}),
    },
  };
}

export async function triggerChatSolution(
  chatId: string
): Promise<{ status: number; chat?: ChatSession; error?: string }> {
  await ensureHydrated();
  const chat = chats.get(chatId);
  if (!chat) {
    return { status: 404, error: 'Conversation not found.' };
  }

  if (chat.mode !== 'socratic_challenge' || !chat.linkedRunId) {
    return {
      status: 400,
      error: 'View Solution applies to active 3-turn Socratic challenge sessions.',
    };
  }

  const result = revealSolution(chat.linkedRunId);
  if (result.error || !result.data) {
    return { status: result.status, error: result.error };
  }

  chat.runState = result.data;
  const latestTutor =
    result.data.conversationHistory[result.data.conversationHistory.length - 1];

  chat.messages.push({
    id: crypto.randomUUID(),
    role: 'user',
    content: 'View Solution (ended Socratic run)',
    createdAt: nowIso(),
  });

  chat.messages.push({
    id: latestTutor?.id ?? crypto.randomUUID(),
    role: 'assistant',
    content:
      latestTutor?.content ??
      'Worked solution revealed. Review the written solution, reference trace, and video explanation below.',
    createdAt: nowIso(),
    feedback: null,
    turnNumber: result.data.turnCount,
    action: 'solution',
    summary: result.data.summary,
    solution: result.data.solution,
    showVisualizer: true,
    showWrittenSolution: true,
    showVideo: true,
  });

  chat.updatedAt = nowIso();
  await persistChats();
  return { status: 200, chat };
}

export async function regenerateChatResponse(
  chatId: string
): Promise<{ status: number; chat?: ChatSession; error?: string }> {
  await ensureHydrated();
  const chat = chats.get(chatId);
  if (!chat) {
    return { status: 404, error: 'Conversation not found.' };
  }

  if (
    chat.mode === 'socratic_challenge' &&
    chat.runState?.runStatus === 'active'
  ) {
    return {
      status: 400,
      error:
        'Regenerate is disabled during an active 3-turn assessed run to preserve turn integrity.',
    };
  }

  const lastUserIndex = [...chat.messages]
    .reverse()
    .findIndex((m) => m.role === 'user');
  if (lastUserIndex === -1) {
    return { status: 400, error: 'No user prompt found to regenerate.' };
  }

  const actualUserIdx = chat.messages.length - 1 - lastUserIndex;
  const targetUserMessage = chat.messages[actualUserIdx];
  const priorHistory = chat.messages
    .slice(0, actualUserIdx)
    .map((m) => ({ role: m.role, content: m.content }));

  // Remove any assistant messages after the last user message
  chat.messages = chat.messages.slice(0, actualUserIdx + 1);

  const regenerated = await generateOpenAssistantMessage(
    targetUserMessage.content,
    null,
    priorHistory,
    chat.runState?.externalVideoUrl
  );

  chat.messages.push(regenerated.message);
  chat.updatedAt = nowIso();
  await persistChats();
  return { status: 200, chat };
}
