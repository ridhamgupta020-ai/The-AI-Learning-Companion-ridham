import type {
  ConceptCardData,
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

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      throw new Error(
        `The server timed out (${res.status}). Please submit your response again.`
      );
    }
    throw new Error(
      `Received a non-JSON response from the server (HTTP ${res.status}). Please refresh and try again.`
    );
  }

  if (!res.ok) {
    const errObj = data as { error?: string };
    throw new Error(
      errObj?.error || `Request failed with status ${res.status}.`
    );
  }

  return data as T;
}

export async function checkHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE}/api/health`);
  return parseJsonResponse<HealthResponse>(res);
}

export async function startNewRun(): Promise<CreateRunResponse> {
  const res = await fetch(`${API_BASE}/api/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  return parseJsonResponse<CreateRunResponse>(res);
}

export async function sendLearnerMessage(
  runId: string,
  message: string
): Promise<RunMutationResponse> {
  const res = await fetch(`${API_BASE}/api/run/${encodeURIComponent(runId)}/message`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }),
  });
  return parseJsonResponse<RunMutationResponse>(res);
}

export async function requestSolution(
  runId: string
): Promise<RunMutationResponse> {
  const res = await fetch(`${API_BASE}/api/run/${encodeURIComponent(runId)}/solution`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  return parseJsonResponse<RunMutationResponse>(res);
}
