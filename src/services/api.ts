import type {
  ChatAttachment,
  ChatMode,
  ChatSession,
  ConceptCardData,
  FeedbackRating,
  PracticeProblemData,
  PublicRunState,
} from '../shared/binarySearchData';

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

export interface CreateRunResponse {
  run: PublicRunState;
  conceptCard: ConceptCardData;
  practiceProblem: PracticeProblemData;
}

export interface RunMutationResponse {
  run: PublicRunState;
}

export interface HealthResponse {
  status: string;
  service: string;
  timestamp: string;
  aiConfigured: boolean;
}

export interface ChatsListResponse {
  chats: ChatSession[];
}

export interface ChatMutationResponse {
  chat: ChatSession;
}

export class ApiError extends Error {
  readonly status: number;
  readonly isNonJson: boolean;
  readonly isSessionExpired: boolean;

  constructor(
    message: string,
    options: {
      status: number;
      isNonJson?: boolean;
      isSessionExpired?: boolean;
    }
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = options.status;
    this.isNonJson = Boolean(options.isNonJson);
    this.isSessionExpired = Boolean(options.isSessionExpired);
  }
}

function sanitizePreview(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

async function parseJsonResponse<T>(
  res: Response,
  endpointLabel: string
): Promise<T> {
  const text = await res.text();
  const contentType = res.headers.get('content-type') ?? 'unknown';

  let data: unknown;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      throw new ApiError(
        `The server timed out (${res.status}) on ${endpointLabel}. Please submit your response again.`,
        { status: res.status, isNonJson: true }
      );
    }
    const preview = sanitizePreview(text);
    const previewNote = preview ? ` (${preview})` : '';
    throw new ApiError(
      `Non-JSON response from ${endpointLabel} (HTTP ${res.status}, ${contentType})${previewNote}. Please refresh and try again.`,
      { status: res.status, isNonJson: true }
    );
  }

  if (!res.ok) {
    const errObj = data as { error?: string };
    const message =
      errObj?.error || `Request failed with status ${res.status}.`;
    const isSessionExpired =
      res.status === 404 && /not found|expired/i.test(message);

    throw new ApiError(message, {
      status: res.status,
      isNonJson: false,
      isSessionExpired,
    });
  }

  return data as T;
}

export async function checkHealth(): Promise<HealthResponse> {
  const endpoint = `${API_BASE}/api/health`;
  const res = await fetch(endpoint);
  return parseJsonResponse<HealthResponse>(res, '/api/health');
}

export async function startNewRun(): Promise<CreateRunResponse> {
  const endpoint = `${API_BASE}/api/run`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  return parseJsonResponse<CreateRunResponse>(res, '/api/run');
}

export async function sendLearnerMessage(
  runId: string,
  message: string
): Promise<RunMutationResponse> {
  const primaryPath = `/api/run/${encodeURIComponent(runId)}/message`;
  try {
    const res = await fetch(`${API_BASE}${primaryPath}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message }),
    });
    return await parseJsonResponse<RunMutationResponse>(res, primaryPath);
  } catch (err) {
    if (err instanceof ApiError && err.isNonJson && err.status === 404) {
      const fallbackPath = '/api/message';
      const fallbackRes = await fetch(`${API_BASE}${fallbackPath}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ runId, message }),
      });
      try {
        return await parseJsonResponse<RunMutationResponse>(
          fallbackRes,
          fallbackPath
        );
      } catch (fallbackErr) {
        try {
          await checkHealth();
        } catch {
          throw new ApiError(
            'Unable to reach the MENTORA backend API. Please refresh the preview or restart the server.',
            { status: 404, isNonJson: true }
          );
        }
        throw fallbackErr;
      }
    }
    throw err;
  }
}

export async function requestSolution(
  runId: string
): Promise<RunMutationResponse> {
  const primaryPath = `/api/run/${encodeURIComponent(runId)}/solution`;
  try {
    const res = await fetch(`${API_BASE}${primaryPath}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    return await parseJsonResponse<RunMutationResponse>(res, primaryPath);
  } catch (err) {
    if (err instanceof ApiError && err.isNonJson && err.status === 404) {
      const fallbackPath = '/api/solution';
      const fallbackRes = await fetch(`${API_BASE}${fallbackPath}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ runId }),
      });
      return await parseJsonResponse<RunMutationResponse>(
        fallbackRes,
        fallbackPath
      );
    }
    throw err;
  }
}

// ChatGPT-style Conversation History & Tutor Endpoints

export async function fetchChats(): Promise<ChatsListResponse> {
  const endpoint = '/api/chats';
  const res = await fetch(`${API_BASE}${endpoint}`);
  return parseJsonResponse<ChatsListResponse>(res, endpoint);
}

export async function createNewChat(
  mode: ChatMode = 'open_tutor',
  title?: string
): Promise<ChatMutationResponse> {
  const endpoint = '/api/chats';
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode, title }),
  });
  return parseJsonResponse<ChatMutationResponse>(res, endpoint);
}

export async function fetchChatById(
  chatId: string
): Promise<ChatMutationResponse> {
  const endpoint = `/api/chats/${encodeURIComponent(chatId)}`;
  const res = await fetch(`${API_BASE}${endpoint}`);
  return parseJsonResponse<ChatMutationResponse>(res, endpoint);
}

export async function renameOrRateChat(
  chatId: string,
  payload: {
    title?: string;
    messageId?: string;
    feedback?: FeedbackRating;
  }
): Promise<ChatMutationResponse> {
  const endpoint = `/api/chats/${encodeURIComponent(chatId)}`;
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<ChatMutationResponse>(res, endpoint);
}

export async function removeChat(
  chatId: string
): Promise<{ deleted: boolean }> {
  const endpoint = `/api/chats/${encodeURIComponent(chatId)}`;
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: 'DELETE',
  });
  return parseJsonResponse<{ deleted: boolean }>(res, endpoint);
}

export async function sendChatPrompt(
  chatId: string,
  message: string,
  attachment?: ChatAttachment | null
): Promise<ChatMutationResponse> {
  const endpoint = `/api/chats/${encodeURIComponent(chatId)}/message`;
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, attachment: attachment ?? undefined }),
  });
  return parseJsonResponse<ChatMutationResponse>(res, endpoint);
}

export async function regenerateChatPrompt(
  chatId: string
): Promise<ChatMutationResponse> {
  const endpoint = `/api/chats/${encodeURIComponent(chatId)}/regenerate`;
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  return parseJsonResponse<ChatMutationResponse>(res, endpoint);
}

export async function revealChatSolution(
  chatId: string
): Promise<ChatMutationResponse> {
  const endpoint = `/api/chats/${encodeURIComponent(chatId)}/solution`;
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  return parseJsonResponse<ChatMutationResponse>(res, endpoint);
}

export interface TranscribeResponse {
  transcript: string;
}

export interface TtsResponse {
  audioBase64: string;
  mimeType: string;
  spokenText: string;
}

export async function transcribeVoiceAudio(
  audioBase64: string,
  mimeType: string
): Promise<TranscribeResponse> {
  const endpoint = '/api/transcribe';
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ audioBase64, mimeType }),
  });
  return parseJsonResponse<TranscribeResponse>(res, endpoint);
}

export async function synthesizeVoiceSpeech(
  text: string
): Promise<TtsResponse> {
  const endpoint = '/api/tts';
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  return parseJsonResponse<TtsResponse>(res, endpoint);
}
