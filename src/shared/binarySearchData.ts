export type UnderstandingLabel =
  | 'Demonstrated Understanding'
  | 'Developing'
  | 'Getting Started';

export type RunStatus = 'active' | 'completed';

export type AssessmentType =
  | 'correct'
  | 'partial'
  | 'incorrect'
  | 'unclear'
  | 'off_topic'
  | 'injection';

export type TutorAction =
  | 'prompt'
  | 'summary'
  | 'clarify'
  | 'hint'
  | 'redirect'
  | 'solution';

export interface ConversationEntry {
  id: string;
  role: 'tutor' | 'learner';
  content: string;
  turnNumber: number;
  action?: TutorAction;
  assessment?: AssessmentType;
  hintNumber?: number;
  isClarification?: boolean;
  isFallback?: boolean;
  fallbackNotice?: string;
  timestamp: string;
}

export interface TraceStep {
  iteration: number;
  low: number;
  high: number;
  mid: number;
  midValue: number;
  comparison: string;
  boundaryUpdate: string;
  found: boolean;
}

export interface ReferenceSolution {
  array: number[];
  target: number;
  iterations: TraceStep[];
  finalIndex: number;
  middleElementsInspected: number;
  searchSuccessful: boolean;
}

export interface UnderstandingSummary {
  label: UnderstandingLabel;
  evidenceExplanation: string;
  observedGap: string;
  nextStep: string;
  solutionRevealed: boolean;
  isFallback: boolean;
  fallbackNotice?: string;
}

export interface ConceptCardData {
  title: string;
  learningObjective: string;
  algorithmSteps: string[];
  importantNotes: string[];
}

export interface PracticeProblemData {
  title: string;
  prompt: string;
  array: number[];
  target: number;
}

export interface PublicRunState {
  runId: string;
  turnCount: number;
  maxTurns: number;
  hintCount: number;
  maxHints: number;
  clarificationUsed: boolean;
  maxClarifications: number;
  runStatus: RunStatus;
  understandingLabel: UnderstandingLabel | null;
  conversationHistory: ConversationEntry[];
  summary: UnderstandingSummary | null;
  solution: ReferenceSolution | null;
  lastAction?: TutorAction;
  aiAvailable?: boolean;
}

export const OFFICIAL_CONCEPT_CARD: ConceptCardData = {
  title: 'Binary Search on a Sorted Array',
  learningObjective:
    'The learner should be able to explain how Binary Search works on a sorted array, trace changes to search boundaries, and identify the position of a target element.',
  algorithmSteps: [
    'Binary Search is an efficient searching algorithm used to find an element in a sorted collection.',
    'It repeatedly divides the search range into two halves.',
    'Initialise low to the first index and high to the last index.',
    'Calculate mid = floor((low + high) / 2).',
    'Compare array[mid] with the target.',
    'If equal, the target is found.',
    'If array[mid] is smaller, update low = mid + 1.',
    'If array[mid] is greater, update high = mid - 1.',
    'Repeat while low <= high.',
    'If low > high, the target is absent.',
  ],
  importantNotes: [
    'Input must be sorted ascending.',
    'Array indexing starts at zero.',
    'Each iteration eliminates approximately half the search range.',
    'Time complexity: O(log n).',
    'Iterative auxiliary space: O(1).',
    'Elements are distinct.',
  ],
};

export const OFFICIAL_PRACTICE_PROBLEM: PracticeProblemData = {
  title: 'Trace Binary Search to Target 31',
  prompt:
    'Explain how Binary Search finds the target value 31 in the sorted array below. Trace the search boundaries (low, high, and mid) at each step and state the final index.',
  array: [3, 8, 12, 17, 23, 31, 38, 42, 56],
  target: 31,
};

export const OFFICIAL_REFERENCE_SOLUTION: ReferenceSolution = {
  array: [3, 8, 12, 17, 23, 31, 38, 42, 56],
  target: 31,
  iterations: [
    {
      iteration: 1,
      low: 0,
      high: 8,
      mid: 4,
      midValue: 23,
      comparison: '31 is greater than 23.',
      boundaryUpdate: 'Update low = 5.',
      found: false,
    },
    {
      iteration: 2,
      low: 5,
      high: 8,
      mid: 6,
      midValue: 38,
      comparison: '31 is smaller than 38.',
      boundaryUpdate: 'Update high = 5.',
      found: false,
    },
    {
      iteration: 3,
      low: 5,
      high: 5,
      mid: 5,
      midValue: 31,
      comparison: '31 equals array[5].',
      boundaryUpdate: 'Target found.',
      found: true,
    },
  ],
  finalIndex: 5,
  middleElementsInspected: 3,
  searchSuccessful: true,
};
