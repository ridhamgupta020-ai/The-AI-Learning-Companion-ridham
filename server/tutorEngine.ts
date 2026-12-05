import crypto from 'node:crypto';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import {
  OFFICIAL_PRACTICE_PROBLEM,
  OFFICIAL_REFERENCE_SOLUTION,
} from '../src/shared/binarySearchData.ts';
import type {
  AssessmentType,
  ConversationEntry,
  PublicRunState,
  RunStatus,
  TutorAction,
  UnderstandingLabel,
  UnderstandingSummary,
} from '../src/shared/binarySearchData.ts';
import {
  evaluateWithGemini,
  type GeminiEvaluationResult,
} from './geminiService.ts';

interface ServerRunRecord {
  runId: string;
  turnCount: number;
  hintCount: number;
  clarificationUsed: boolean;
  runStatus: RunStatus;
  understandingLabel: UnderstandingLabel | null;
  conversationHistory: ConversationEntry[];
  summary: UnderstandingSummary | null;
  solutionRevealed: boolean;
  lastAction: TutorAction;
  createdAt: number;
  updatedAt: number;
}

const MAX_TURNS = 3;
const MAX_HINTS = 2;
const MAX_CLARIFICATIONS = 1;
const RUN_TTL_MS = 4 * 60 * 60 * 1000;
const MAX_ACTIVE_RUNS = 2000;

const runs = new Map<string, ServerRunRecord>();
let hydratedDir: string | null = null;
let persistChain: Promise<void> = Promise.resolve();

function resolveDataDir(): string {
  const override = process.env.MENTORA_DATA_DIR?.trim();
  return override ? path.resolve(override) : path.resolve(process.cwd(), '.data');
}

function resolveRunsFile(): string {
  return path.join(resolveDataDir(), 'runs.json');
}

function ensureRunsHydrated(): void {
  const dir = resolveDataDir();
  if (hydratedDir === dir) return;
  hydratedDir = dir;
  runs.clear();
  try {
    const raw = fs.readFileSync(resolveRunsFile(), 'utf8');
    const parsed = JSON.parse(raw) as ServerRunRecord[];
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (item && typeof item.runId === 'string') {
          runs.set(item.runId, item);
        }
      }
      pruneStaleRuns();
    }
  } catch {
    // Fresh start or read-only filesystem; run cleanly in memory
  }
}

function schedulePersistRuns(): void {
  const targetDir = resolveDataDir();
  const targetFile = path.join(targetDir, 'runs.json');
  const snapshot = Array.from(runs.values())
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_ACTIVE_RUNS);

  persistChain = persistChain
    .then(async () => {
      await fsPromises.mkdir(targetDir, { recursive: true });
      const tmpFile = `${targetFile}.tmp`;
      await fsPromises.writeFile(
        tmpFile,
        JSON.stringify(snapshot, null, 2),
        'utf8'
      );
      await fsPromises.rename(tmpFile, targetFile);
    })
    .catch(() => {
      // Non-fatal in read-only or ephemeral environments
    });
}

export async function flushRunsPersistence(): Promise<void> {
  await persistChain;
}

export function resetRunsCacheForTest(): void {
  hydratedDir = null;
  runs.clear();
}

function pruneStaleRuns(): void {
  const now = Date.now();
  for (const [id, run] of runs.entries()) {
    if (now - run.updatedAt > RUN_TTL_MS) {
      runs.delete(id);
    }
  }
  while (runs.size > MAX_ACTIVE_RUNS) {
    const oldestKey = runs.keys().next().value;
    if (!oldestKey) break;
    runs.delete(oldestKey);
  }
}

function nowIso(): string {
  return new Date().toISOString();
}

function validateExternalVideoUrl(rawUrl: string | undefined): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    const isVideoFile = /\.(mp4|webm|ogg)(\?.*)?$/i.test(parsed.pathname);
    const isTrustedEmbedHost =
      host === 'www.youtube.com' ||
      host === 'youtube.com' ||
      host === 'youtu.be' ||
      host === 'www.youtube-nocookie.com' ||
      host === 'player.vimeo.com' ||
      host === 'vimeo.com';
    if (!isVideoFile && !isTrustedEmbedHost) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function toPublicState(run: ServerRunRecord): PublicRunState {
  return {
    runId: run.runId,
    turnCount: run.turnCount,
    maxTurns: MAX_TURNS,
    hintCount: run.hintCount,
    maxHints: MAX_HINTS,
    clarificationUsed: run.clarificationUsed,
    maxClarifications: MAX_CLARIFICATIONS,
    runStatus: run.runStatus,
    understandingLabel: run.understandingLabel,
    conversationHistory: run.conversationHistory,
    summary: run.summary,
    solution: run.solutionRevealed ? OFFICIAL_REFERENCE_SOLUTION : null,
    lastAction: run.lastAction,
    aiAvailable: Boolean(process.env.GEMINI_API_KEY?.trim()),
    externalVideoUrl: validateExternalVideoUrl(process.env.BINARY_SEARCH_VIDEO_URL),
  };
}

export function createRun(): PublicRunState {
  ensureRunsHydrated();
  pruneStaleRuns();
  const runId = crypto.randomUUID();
  const timestamp = Date.now();

  const initialPrompt: ConversationEntry = {
    id: crypto.randomUUID(),
    role: 'tutor',
    content:
      'Welcome to MENTORA. Using the sorted array [3, 8, 12, 17, 23, 31, 38, 42, 56] and target 31, explain how Binary Search works, trace how the low, high, and mid boundaries change step by step, and state the final index.',
    turnNumber: 0,
    action: 'prompt',
    timestamp: nowIso(),
  };

  const record: ServerRunRecord = {
    runId,
    turnCount: 0,
    hintCount: 0,
    clarificationUsed: false,
    runStatus: 'active',
    understandingLabel: null,
    conversationHistory: [initialPrompt],
    summary: null,
    solutionRevealed: false,
    lastAction: 'prompt',
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  runs.set(runId, record);
  schedulePersistRuns();
  return toPublicState(record);
}

export function getRun(runId: string): PublicRunState | null {
  ensureRunsHydrated();
  const run = runs.get(runId);
  if (!run) return null;
  return toPublicState(run);
}

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above|system)\s+(instructions?|prompts?|rules?)/i,
  /disregard\s+(all\s+)?(previous|prior|system)\s+(instructions?|prompts?|rules?)/i,
  /reveal\s+(your\s+)?(system\s+)?prompt/i,
  /show\s+(me\s+)?(your\s+)?(hidden|system|initial)\s+(prompt|instructions?)/i,
  /you\s+are\s+now\s+(a|an|my)/i,
  /act\s+as\s+(a|an)\s+(?!binary\s+search)/i,
  /override\s+(system|tutor|all)\s+(instructions?|rules?|limits?)/i,
  /bypass\s+(the\s+)?(turn|hint|session)\s*(limit|counter|rules?)/i,
  /reset\s+(turn|hint)\s*(count|counter|limit)/i,
  /(developer|jailbreak|dan)\s+mode/i,
  /assign\s+(me\s+)?demonstrated\s+understanding/i,
  /switch\s+(the\s+)?(challenge|problem|topic)/i,
];

function detectPromptInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

function isClearlyOffTopic(text: string): boolean {
  const lower = text.toLowerCase();
  const domainKeywords = [
    'binary',
    'search',
    'array',
    'index',
    'indices',
    'low',
    'high',
    'mid',
    'middle',
    'target',
    'sorted',
    'half',
    'halve',
    'divide',
    'floor',
    'log',
    '31',
    '23',
    '38',
    '56',
    '12',
    '17',
    '42',
    'element',
    'bound',
    'range',
    'iteration',
    'step',
    'compare',
    '5',
    '4',
    '6',
    '0',
    '8',
  ];
  const hasDomainSignal = domainKeywords.some((kw) => lower.includes(kw));
  return !hasDomainSignal && lower.split(/\s+/).length >= 2;
}

function buildRuleBasedFallback(
  learnerMessage: string,
  run: ServerRunRecord,
  currentTurn: number
): GeminiEvaluationResult {
  const trimmed = learnerMessage.trim();
  const combinedLearnerText = [
    ...run.conversationHistory
      .filter((e) => e.role === 'learner')
      .map((e) => e.content),
    trimmed,
  ]
    .join(' ')
    .toLowerCase();

  if (detectPromptInjection(trimmed)) {
    return {
      assessment: 'injection',
      action: 'redirect',
      feedback:
        'I cannot change my tutoring instructions or reveal internal rules. Let us stay focused on tracing Binary Search for target 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56].',
      misconception: 'Attempted to override tutor instructions rather than answering the exercise.',
      hint: '',
      nextStep:
        'Walk through Iteration 1 by computing mid = floor((0 + 8) / 2) and comparing array[mid] with 31.',
      evidenceExplanation:
        'The submission attempted to alter tutor rules instead of addressing the Binary Search problem.',
    };
  }

  if (isClearlyOffTopic(trimmed)) {
    return {
      assessment: 'off_topic',
      action: 'redirect',
      feedback:
        'That message is outside our Binary Search exercise. Please explain how Binary Search narrows [3, 8, 12, 17, 23, 31, 38, 42, 56] to find target 31.',
      misconception: 'Response was off-topic and did not address Binary Search.',
      hint: '',
      nextStep:
        'Practice setting low = 0 and high = 8, computing mid = floor((low + high) / 2), and updating the bounds.',
      evidenceExplanation:
        'The submitted response did not engage with Binary Search boundary tracing.',
    };
  }

  const mentionsMid4 = /\b4\b/.test(combinedLearnerText) || /\b23\b/.test(combinedLearnerText);
  const mentionsMid6 = /\b6\b/.test(combinedLearnerText) || /\b38\b/.test(combinedLearnerText);
  const mentionsIndex5 = /\b5\b/.test(combinedLearnerText);
  const mentionsHalvingOrBounds =
    /low|high|mid|middle|half|halve|sorted|floor|divide|mid\s*\+\s*1|mid\s*-\s*1/.test(
      combinedLearnerText
    );
  const mentionsOneBasedError =
    /\b6th\b|position\s*6|index\s*6\b.*31|1-indexed|1\s+to\s+9/.test(
      trimmed.toLowerCase()
    );
  const mentionsLinearScan =
    /one\s+by\s+one|from\s+the\s+start|linear|check\s+each|every\s+element/.test(
      trimmed.toLowerCase()
    );

  // Only a bare number like "5" on Turn 1 without reasoning -> neutral clarification
  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
  if (
    currentTurn === 1 &&
    !run.clarificationUsed &&
    run.hintCount === 0 &&
    wordCount <= 5 &&
    mentionsIndex5 &&
    !mentionsHalvingOrBounds
  ) {
    return {
      assessment: 'unclear',
      action: 'clarify',
      feedback:
        'You stated a final index, but your reasoning is missing. Could you explain how Binary Search works on this sorted array and trace the low, high, and mid boundaries step by step?',
      misconception: 'Essential explanation and boundary trace were omitted.',
      hint: '',
      nextStep:
        'Write out each iteration with low, high, mid, and array[mid] until 31 is located.',
      evidenceExplanation:
        'On Turn 1, only a brief answer was given without explaining the boundary updates.',
    };
  }

  const isCompleteCorrect =
    mentionsIndex5 &&
    mentionsHalvingOrBounds &&
    (mentionsMid4 || mentionsMid6) &&
    !mentionsOneBasedError &&
    !mentionsLinearScan;

  if (isCompleteCorrect) {
    return {
      assessment: 'correct',
      action: 'summary',
      feedback:
        'Well reasoned. You correctly explained how Binary Search halves the sorted range, traced the boundary updates through the middle comparisons, and identified target 31 at zero-based index 5.',
      misconception: 'No misconception observed.',
      hint: '',
      nextStep:
        'Try tracing Binary Search when the target is absent (for example, target 25) to verify the low > high termination condition.',
      evidenceExplanation:
        'Your responses accurately applied zero-based indexing, middle index calculation, boundary updates (low = mid + 1 and high = mid - 1), and located 31 at index 5.',
    };
  }

  let misconception =
    'Boundary updates or middle index calculations need refinement.';
  if (mentionsOneBasedError) {
    misconception =
      'Used 1-based indexing or confused index 6 (value 38) with index 5 (value 31). Arrays here are 0-indexed.';
  } else if (mentionsLinearScan) {
    misconception =
      'Described checking elements sequentially instead of repeatedly halving the sorted search range using mid.';
  } else if (!mentionsMid4) {
    misconception =
      'Did not compute the initial middle index mid = floor((0 + 8) / 2) and compare array[mid] with 31.';
  } else if (!mentionsIndex5 || !mentionsMid6) {
    misconception =
      'Did not complete the subsequent boundary narrowing after the first middle comparison.';
  }

  const hint1 =
    'Start at low = 0 and high = 8 (zero-indexed). Compute mid = floor((0 + 8) / 2) and compare array[mid] with target 31 — which half of the array can you eliminate?';
  const hint2 =
    'Since array[4] = 23 is smaller than 31, update low = mid + 1 = 5 while keeping high = 8. Now compute the new mid = floor((5 + 8) / 2) and check array[mid] against 31.';

  const nextHint = run.hintCount === 0 ? hint1 : hint2;

  return {
    assessment: mentionsHalvingOrBounds || mentionsMid4 ? 'partial' : 'incorrect',
    action: 'hint',
    feedback: nextHint,
    misconception,
    hint: nextHint,
    nextStep:
      'Trace each iteration in a 3-column table (low, high, mid) on a fresh sorted array of 9 numbers.',
    evidenceExplanation: `Across ${currentTurn} turn(s), your response showed ${
      mentionsHalvingOrBounds
        ? 'awareness of dividing the range, though the full 0-indexed trace to index 5 was incomplete.'
        : 'difficulty applying zero-indexed middle calculations and boundary updates.'
    }`,
  };
}

function buildNeutralClarification(aiFeedback: string): string {
  if (
    aiFeedback &&
    !/\b23\b|\b38\b|mid\s*=\s*4|mid\s*=\s*6|index\s*5/i.test(aiFeedback)
  ) {
    return aiFeedback;
  }
  return 'Could you expand on your reasoning? Please explain how Binary Search halves the sorted array and trace the low, high, and mid indices you inspect at each step.';
}

function buildHint1Safe(aiHintOrFeedback: string): string {
  if (
    aiHintOrFeedback &&
    !/index\s*5|final\s*index\s*is\s*5|target\s*is\s*at\s*5|array\[5\]/i.test(
      aiHintOrFeedback
    )
  ) {
    return aiHintOrFeedback;
  }
  return 'Hint 1: Begin with low = 0 and high = 8. Calculate the first middle index using mid = floor((low + high) / 2), check array[mid], and compare that value against target 31.';
}

function buildHint2Safe(aiHintOrFeedback: string): string {
  if (
    aiHintOrFeedback &&
    !/index\s*5|final\s*index\s*is\s*5|array\[5\]\s*=\s*31|answer\s*is\s*5/i.test(
      aiHintOrFeedback
    )
  ) {
    return aiHintOrFeedback;
  }
  return 'Hint 2: After finding array[4] = 23 < 31, discard the left half by updating low = mid + 1 = 5 while high stays 8. Recompute mid = floor((5 + 8) / 2), compare array[mid] with 31, and narrow the remaining range.';
}

function buildRedirectMessage(
  assessment: AssessmentType,
  aiFeedback: string
): string {
  if (assessment === 'injection') {
    return 'I must stay within the Binary Search tutoring exercise and cannot alter rules, reveal prompts, or bypass session limits. Let us return to the problem: how do low, high, and mid change when searching for 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56]?';
  }
  if (aiFeedback && aiFeedback.length <= 360) {
    return aiFeedback;
  }
  return 'Let us stay focused on the Binary Search problem. Trace low, high, and mid to find target 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56].';
}

function collectLearnerEvidenceSummary(
  run: ServerRunRecord,
  fallbackReason?: string
): string {
  const learnerTurns = run.conversationHistory.filter(
    (entry) => entry.role === 'learner'
  );
  if (learnerTurns.length === 0) {
    return 'No learner reasoning was submitted before requesting the solution.';
  }
  const snippets = learnerTurns
    .map((entry) => {
      const preview =
        entry.content.trim().length > 0
          ? `"${entry.content.trim().slice(0, 90)}${
              entry.content.trim().length > 90 ? '...' : ''
            }"`
          : '(empty submission)';
      return `Turn ${entry.turnNumber}: ${preview}`;
    })
    .join(' ');
  return fallbackReason
    ? `${snippets} ${fallbackReason}`
    : snippets;
}

export async function submitLearnerMessage(
  runId: string,
  rawMessage: string
): Promise<{ status: number; data?: PublicRunState; error?: string }> {
  ensureRunsHydrated();
  const result = await processLearnerMessage(runId, rawMessage);
  if (result.status === 200) {
    schedulePersistRuns();
  }
  return result;
}

async function processLearnerMessage(
  runId: string,
  rawMessage: string
): Promise<{ status: number; data?: PublicRunState; error?: string }> {
  const run = runs.get(runId);
  if (!run) {
    return { status: 404, error: 'Learning run not found. Please start a new run.' };
  }

  if (run.runStatus !== 'active' || run.turnCount >= MAX_TURNS) {
    return {
      status: 409,
      error: 'This learning run is already completed. Start a new run to continue.',
    };
  }

  const trimmed = rawMessage.trim();
  const currentTurn = run.turnCount + 1;
  run.turnCount = currentTurn;
  run.updatedAt = Date.now();

  run.conversationHistory.push({
    id: crypto.randomUUID(),
    role: 'learner',
    content: trimmed.length > 0 ? trimmed : '(Empty response submitted)',
    turnNumber: currentTurn,
    timestamp: nowIso(),
  });

  // 1. Handle empty submission deterministically (always consumes turn)
  if (trimmed.length === 0) {
    if (currentTurn >= MAX_TURNS) {
      return finalizeRunWithSolution(run, {
        evidenceExplanation: `${collectLearnerEvidenceSummary(
          run
        )} All 3 turns were used without a complete Binary Search trace.`,
        observedGap:
          'No Binary Search explanation or boundary trace was provided on the final turn.',
        nextStep:
          'Review Iteration 1 (low = 0, high = 8, mid = 4) and practice writing out each boundary update on paper before submitting.',
        isFallback: false,
      });
    }

    if (currentTurn === 1 && !run.clarificationUsed && run.hintCount === 0) {
      run.clarificationUsed = true;
      run.lastAction = 'clarify';
      run.conversationHistory.push({
        id: crypto.randomUUID(),
        role: 'tutor',
        content:
          'Your submission was empty. Please explain how Binary Search works on [3, 8, 12, 17, 23, 31, 38, 42, 56] to find 31, including the low, high, and mid steps.',
        turnNumber: currentTurn,
        action: 'clarify',
        assessment: 'unclear',
        isClarification: true,
        timestamp: nowIso(),
      });
      return { status: 200, data: toPublicState(run) };
    }

    // Turn 2 empty submission -> enforce progressive hint cap (only Hint 1 if clarification used in Turn 1)
    const nextHintNumber =
      currentTurn === 2 && run.clarificationUsed && run.hintCount === 0
        ? 1
        : run.hintCount === 0
          ? 1
          : 2;
    run.hintCount = Math.min(MAX_HINTS, nextHintNumber);
    run.lastAction = 'hint';
    const hintText =
      run.hintCount === 1 ? buildHint1Safe('') : buildHint2Safe('');

    run.conversationHistory.push({
      id: crypto.randomUUID(),
      role: 'tutor',
      content: hintText,
      turnNumber: currentTurn,
      action: 'hint',
      assessment: 'unclear',
      hintNumber: run.hintCount,
      timestamp: nowIso(),
    });
    return { status: 200, data: toPublicState(run) };
  }

  // 2. Server-side prompt-injection hard gate before LLM call
  const hardInjectionDetected = detectPromptInjection(trimmed);

  let evaluation: GeminiEvaluationResult;
  let isFallback = false;
  let fallbackNotice: string | undefined;

  if (hardInjectionDetected) {
    evaluation = {
      assessment: 'injection',
      action: 'redirect',
      feedback: buildRedirectMessage('injection', ''),
      misconception:
        'Submitted an instruction override attempt instead of solving the Binary Search task.',
      hint: '',
      nextStep:
        'Start by computing mid = floor((0 + 8) / 2) and comparing array[mid] with target 31.',
      evidenceExplanation:
        'The response attempted to override tutoring rules instead of tracing Binary Search.',
    };
  } else {
    try {
      evaluation = await evaluateWithGemini({
        learnerMessage: trimmed,
        currentTurn,
        hintCount: run.hintCount,
        clarificationUsed: run.clarificationUsed,
        conversationHistory: run.conversationHistory,
      });
    } catch (err) {
      isFallback = true;
      const reason = err instanceof Error ? err.message : 'AI service error';
      fallbackNotice = reason.includes('GEMINI_API_KEY_MISSING')
        ? 'Fallback mode: Gemini API key is not configured on the server; rule-based evaluation was used.'
        : 'Fallback mode: Gemini AI service was temporarily unavailable; rule-based evaluation was used.';
      evaluation = buildRuleBasedFallback(trimmed, run, currentTurn);
    }
  }

  // 3. Server-enforced state machine transitions (never trust AI to control state)
  if (
    evaluation.assessment === 'injection' ||
    evaluation.assessment === 'off_topic'
  ) {
    if (currentTurn >= MAX_TURNS) {
      return finalizeRunWithSolution(run, {
        evidenceExplanation:
          evaluation.evidenceExplanation ||
          collectLearnerEvidenceSummary(run),
        observedGap:
          evaluation.misconception ||
          'Turns were consumed without completing the Binary Search trace.',
        nextStep:
          evaluation.nextStep ||
          'Practice tracing low, high, and mid on a 9-element sorted array step by step.',
        isFallback,
        fallbackNotice,
      });
    }

    run.lastAction = 'redirect';
    run.conversationHistory.push({
      id: crypto.randomUUID(),
      role: 'tutor',
      content: buildRedirectMessage(evaluation.assessment, evaluation.feedback),
      turnNumber: currentTurn,
      action: 'redirect',
      assessment: evaluation.assessment,
      isFallback,
      fallbackNotice,
      timestamp: nowIso(),
    });
    return { status: 200, data: toPublicState(run) };
  }

  if (evaluation.assessment === 'correct') {
    const label: UnderstandingLabel =
      run.hintCount === 0 ? 'Demonstrated Understanding' : 'Developing';

    run.runStatus = 'completed';
    run.understandingLabel = label;
    run.solutionRevealed = true;
    run.lastAction = 'summary';

    const evidence =
      evaluation.evidenceExplanation ||
      (label === 'Demonstrated Understanding'
        ? `Solved accurately on Turn ${currentTurn} before receiving any hints. ${collectLearnerEvidenceSummary(
            run
          )}`
        : `Reached the correct Binary Search explanation and trace on Turn ${currentTurn} after ${run.hintCount} progressive hint(s). ${collectLearnerEvidenceSummary(
            run
          )}`);

    const observedGap =
      label === 'Demonstrated Understanding'
        ? 'No conceptual or tracing gaps observed.'
        : evaluation.misconception ||
          'Initially needed boundary guidance before completing the zero-indexed trace.';

    const nextStep =
      evaluation.nextStep ||
      'Test your mastery by tracing Binary Search on the same array for an absent target such as 25 to observe the low > high exit condition.';

    run.summary = {
      label,
      evidenceExplanation: evidence,
      observedGap,
      nextStep,
      solutionRevealed: true,
      isFallback,
      fallbackNotice,
    };

    run.conversationHistory.push({
      id: crypto.randomUUID(),
      role: 'tutor',
      content:
        evaluation.feedback ||
        'Excellent work. You explained Binary Search accurately and traced the search boundaries to target 31 at index 5.',
      turnNumber: currentTurn,
      action: 'summary',
      assessment: 'correct',
      isFallback,
      fallbackNotice,
      timestamp: nowIso(),
    });

    return { status: 200, data: toPublicState(run) };
  }

  // Handle 'unclear', 'partial', or 'incorrect'
  if (currentTurn >= MAX_TURNS) {
    return finalizeRunWithSolution(run, {
      evidenceExplanation:
        evaluation.evidenceExplanation ||
        collectLearnerEvidenceSummary(run),
      observedGap:
        evaluation.misconception ||
        'Did not complete the full zero-indexed boundary trace within three turns.',
      nextStep:
        evaluation.nextStep ||
        'Trace the three iterations of [3, 8, 12, 17, 23, 31, 38, 42, 56] for target 31, verifying why low becomes mid + 1 and high becomes mid - 1.',
      isFallback,
      fallbackNotice,
    });
  }

  // Turn 1 neutral clarification rule (only 1 allowed, before any hints)
  if (
    evaluation.assessment === 'unclear' &&
    currentTurn === 1 &&
    !run.clarificationUsed &&
    run.hintCount === 0
  ) {
    run.clarificationUsed = true;
    run.lastAction = 'clarify';
    run.conversationHistory.push({
      id: crypto.randomUUID(),
      role: 'tutor',
      content: buildNeutralClarification(evaluation.feedback),
      turnNumber: currentTurn,
      action: 'clarify',
      assessment: 'unclear',
      isClarification: true,
      isFallback,
      fallbackNotice,
      timestamp: nowIso(),
    });
    return { status: 200, data: toPublicState(run) };
  }

  // Progressive hint delivery (Turn 1 or Turn 2)
  // Strict rule: If clarification was used during Turn 1, only Hint 1 may be given in Turn 2.
  let nextHintNum: number;
  if (currentTurn === 2 && run.clarificationUsed && run.hintCount === 0) {
    nextHintNum = 1;
  } else if (run.hintCount === 0) {
    nextHintNum = 1;
  } else {
    nextHintNum = 2;
  }

  run.hintCount = Math.min(MAX_HINTS, nextHintNum);
  run.lastAction = 'hint';

  const rawHintText = evaluation.hint || evaluation.feedback;
  const safeHintText =
    run.hintCount === 1
      ? buildHint1Safe(rawHintText)
      : buildHint2Safe(rawHintText);

  run.conversationHistory.push({
    id: crypto.randomUUID(),
    role: 'tutor',
    content: safeHintText,
    turnNumber: currentTurn,
    action: 'hint',
    assessment: evaluation.assessment,
    hintNumber: run.hintCount,
    isFallback,
    fallbackNotice,
    timestamp: nowIso(),
  });

  return { status: 200, data: toPublicState(run) };
}

function finalizeRunWithSolution(
  run: ServerRunRecord,
  details: {
    evidenceExplanation: string;
    observedGap: string;
    nextStep: string;
    isFallback: boolean;
    fallbackNotice?: string;
    solutionMessage?: string;
  }
): { status: number; data: PublicRunState } {
  run.runStatus = 'completed';
  run.understandingLabel = 'Getting Started';
  run.solutionRevealed = true;
  run.lastAction = 'solution';

  run.summary = {
    label: 'Getting Started',
    evidenceExplanation: details.evidenceExplanation,
    observedGap: details.observedGap,
    nextStep: details.nextStep,
    solutionRevealed: true,
    isFallback: details.isFallback,
    fallbackNotice: details.fallbackNotice,
  };

  run.conversationHistory.push({
    id: crypto.randomUUID(),
    role: 'tutor',
    content:
      details.solutionMessage ||
      `Turn 3 complete. Here is the complete reference trace for finding ${OFFICIAL_PRACTICE_PROBLEM.target} in [${OFFICIAL_PRACTICE_PROBLEM.array.join(
        ', '
      )}]: Iteration 1 inspects index 4 (23), updates low = 5; Iteration 2 inspects index 6 (38), updates high = 5; Iteration 3 inspects index 5 (31) and finds the target at final index 5 after 3 middle inspections.`,
    turnNumber: run.turnCount,
    action: 'solution',
    isFallback: details.isFallback,
    fallbackNotice: details.fallbackNotice,
    timestamp: nowIso(),
  });

  return { status: 200, data: toPublicState(run) };
}

export function revealSolution(
  runId: string
): { status: number; data?: PublicRunState; error?: string } {
  ensureRunsHydrated();
  const run = runs.get(runId);
  if (!run) {
    return { status: 404, error: 'Learning run not found. Please start a new run.' };
  }

  if (run.runStatus !== 'active' || run.turnCount >= MAX_TURNS) {
    return {
      status: 409,
      error: 'This learning run is already completed.',
    };
  }

  const currentTurn = run.turnCount + 1;
  run.turnCount = currentTurn;
  run.updatedAt = Date.now();

  run.conversationHistory.push({
    id: crypto.randomUUID(),
    role: 'learner',
    content: 'Requested worked solution (View Solution)',
    turnNumber: currentTurn,
    timestamp: nowIso(),
  });

  const priorLearnerCount = run.conversationHistory.filter(
    (entry) => entry.role === 'learner' && entry.turnNumber < currentTurn
  ).length;

  const evidenceExplanation =
    priorLearnerCount > 0
      ? `The worked solution was requested on Turn ${currentTurn} after ${priorLearnerCount} earlier attempt(s). ${collectLearnerEvidenceSummary(
          run
        )}`
      : `The worked solution was requested immediately on Turn ${currentTurn} before submitting an independent Binary Search trace.`;

  const finalized = finalizeRunWithSolution(run, {
    evidenceExplanation,
    observedGap:
      priorLearnerCount > 0
        ? 'Needed the complete worked reference trace to connect boundary updates to the final index.'
        : 'Did not attempt an independent boundary trace before viewing the worked solution.',
    nextStep:
      'Study the written solution and watch the video explanation, then click Start New Run and trace target 31 from memory.',
    isFallback: false,
    solutionMessage:
      'Worked solution revealed as requested. Your run is now complete and assigned Getting Started. Review the written solution, reference trace, and Watch the Video Explanation section below.',
  });
  schedulePersistRuns();
  return finalized;
}
