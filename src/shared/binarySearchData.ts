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
  whyCorrect: string;
  examplesAndConcepts: string[];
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

export type ChatMode = 'open_tutor' | 'socratic_challenge';

export type FeedbackRating = 'like' | 'dislike' | null;

export interface ChatAttachment {
  name: string;
  size: number;
  content: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  feedback?: FeedbackRating;
  attachment?: { name: string; size: number };
  showVisualizer?: boolean;
  showVideo?: boolean;
  showWrittenSolution?: boolean;
  summary?: UnderstandingSummary | null;
  solution?: ReferenceSolution | null;
  turnNumber?: number;
  action?: TutorAction;
  hintNumber?: number;
  isFallback?: boolean;
  fallbackNotice?: string;
}

export interface ChatSession {
  id: string;
  title: string;
  mode: ChatMode;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
  linkedRunId?: string | null;
  runState?: PublicRunState | null;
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
  externalVideoUrl?: string | null;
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
  whyCorrect:
    'Because the array [3, 8, 12, 17, 23, 31, 38, 42, 56] is sorted in ascending order and zero-indexed, comparing the middle element at each step safely eliminates an entire half of the remaining candidates. At index 4, 23 < 31 proves 31 cannot lie in indices 0..4 (low updates to 5). At index 6, 38 > 31 proves 31 cannot lie in indices 6..8 (high updates to 5). Narrowing to low = 5, high = 5 inspects array[5] = 31 and confirms target 31 sits at index 5 in 3 middle comparisons.',
  examplesAndConcepts: [
    'Sorted Prerequisite: If the array were unsorted (for example, [31, 8, 23, ...]), seeing 23 < 31 would wrongly discard index 0 where 31 sits.',
    'Off-by-One Boundary Update: Using low = mid + 1 and high = mid - 1 (not low = mid or high = mid) shrinks the search interval strictly and avoids infinite loops when low == high.',
    'Absent Target Example: Searching for target 25 inspects 23 (low = 5), 38 (high = 5), and 31 (high = 4). Once low (5) > high (4), the loop stops and reports target absent.',
    'Complexity Invariants: Halving the range gives O(log n) worst-case time complexity, while keeping only low, high, and mid uses O(1) iterative auxiliary space.',
  ],
};

export interface VideoChapter {
  id: number;
  startSec: number;
  endSec: number;
  title: string;
  caption: string;
  narration: string;
  low: number;
  high: number;
  mid: number | null;
  comparisonText: string;
  found: boolean;
  complexityNote?: string;
}

export const BINARY_SEARCH_VIDEO_DURATION_SEC = 54;

export const BINARY_SEARCH_VIDEO_TITLE =
  'Binary Search Visual Walkthrough: Finding 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56]';

export const BINARY_SEARCH_VIDEO_CHAPTERS: VideoChapter[] = [
  {
    id: 1,
    startSec: 0,
    endSec: 6,
    title: '1. What Binary Search Is',
    caption:
      'Binary Search finds a target in a sorted collection by repeatedly cutting the search range in half.',
    narration:
      'Binary Search is an efficient searching algorithm that locates a target value by dividing the remaining search range in half at every step, instead of checking elements one by one.',
    low: 0,
    high: 8,
    mid: null,
    comparisonText: 'Goal: Locate target 31 in 9 sorted elements.',
    found: false,
  },
  {
    id: 2,
    startSec: 6,
    endSec: 12,
    title: '2. Why the Array Must Be Sorted',
    caption:
      'Ascending order guarantees that every element left of mid is smaller and every element right of mid is larger.',
    narration:
      'The array [3, 8, 12, 17, 23, 31, 38, 42, 56] must be sorted ascending. Because values increase left to right, a single middle comparison tells us which half cannot contain 31.',
    low: 0,
    high: 8,
    mid: null,
    comparisonText: 'Sorted invariant: array[0] < array[1] < ... < array[8].',
    found: false,
  },
  {
    id: 3,
    startSec: 12,
    endSec: 18,
    title: '3. How Low, High, and Mid Work',
    caption:
      'Initialise low = 0 and high = 8. Compute mid = floor((low + high) / 2) to pick the middle index.',
    narration:
      'Using zero-based indexing, we set low to index 0 and high to the last index 8. Each iteration calculates mid = floor((low + high) / 2) and inspects array[mid].',
    low: 0,
    high: 8,
    mid: 4,
    comparisonText: 'mid = floor((0 + 8) / 2) = 4',
    found: false,
  },
  {
    id: 4,
    startSec: 18,
    endSec: 25,
    title: '4. First Comparison: 23 versus 31',
    caption:
      'Iteration 1: array[4] is 23. Since 31 > 23, discard indices 0..4 and update low = mid + 1 = 5.',
    narration:
      'In Iteration 1, mid is 4 and array[4] equals 23. Because 31 is greater than 23, 31 cannot be at index 4 or anywhere to its left, so we update low = 5 while high remains 8.',
    low: 0,
    high: 8,
    mid: 4,
    comparisonText: '23 < 31 -> Eliminate left half, update low = 5.',
    found: false,
  },
  {
    id: 5,
    startSec: 25,
    endSec: 32,
    title: '5. Second Comparison: 38 versus 31',
    caption:
      'Iteration 2: mid = floor((5 + 8) / 2) = 6, array[6] = 38. Since 31 < 38, update high = mid - 1 = 5.',
    narration:
      'In Iteration 2, the active range is indices 5 to 8. We compute mid = floor((5 + 8) / 2) = 6, where array[6] is 38. Because 31 is smaller than 38, we discard indices 6..8 and update high = 5.',
    low: 5,
    high: 8,
    mid: 6,
    comparisonText: '38 > 31 -> Eliminate right half, update high = 5.',
    found: false,
  },
  {
    id: 6,
    startSec: 32,
    endSec: 38,
    title: '6. Third Comparison: 31 versus 31',
    caption:
      'Iteration 3: low = 5, high = 5, mid = 5. array[5] equals 31 — exact match!',
    narration:
      'In Iteration 3, both low and high equal 5, giving mid = floor((5 + 5) / 2) = 5. Inspecting array[5] gives 31, which matches our target 31.',
    low: 5,
    high: 5,
    mid: 5,
    comparisonText: '31 == 31 -> Target matched at index 5!',
    found: true,
  },
  {
    id: 7,
    startSec: 38,
    endSec: 44,
    title: '7. Why the Target Is Found at Index 5',
    caption:
      'Zero-based indexing places 31 at position 5 (the 6th element), reached after 3 middle inspections.',
    narration:
      'Because array indices start at zero (3 at 0, 8 at 1, 12 at 2, 17 at 3, 23 at 4, and 31 at 5), the target is found at final index 5 after inspecting 3 middle elements: 23, 38, and 31.',
    low: 5,
    high: 5,
    mid: 5,
    comparisonText: 'Final index: 5 · Middle elements inspected: 3 · Found: Yes',
    found: true,
  },
  {
    id: 8,
    startSec: 44,
    endSec: 49,
    title: '8. Time Complexity O(log n)',
    caption:
      'Eliminating half the remaining elements each step yields O(log n) worst-case time complexity.',
    narration:
      'Each comparison eliminates roughly half of the search space. For n = 9 elements, Binary Search finishes in at most ceil(log2(9)) steps, giving O(log n) time complexity.',
    low: 5,
    high: 5,
    mid: 5,
    comparisonText: 'Time complexity: O(log n) — halves range each iteration',
    found: true,
    complexityNote: 'Time: O(log n)',
  },
  {
    id: 9,
    startSec: 49,
    endSec: 54,
    title: '9. Iterative Space Complexity O(1)',
    caption:
      'Tracking only low, high, and mid requires constant memory: O(1) iterative auxiliary space.',
    narration:
      'An iterative Binary Search only stores a fixed handful of integer variables—low, high, and mid—regardless of array size, giving O(1) auxiliary space complexity.',
    low: 5,
    high: 5,
    mid: 5,
    comparisonText: 'Iterative auxiliary space: O(1) — constant pointers only',
    found: true,
    complexityNote: 'Space: O(1)',
  },
];

export const BINARY_SEARCH_KEY_POINTS: string[] = [
  'Input must be sorted ascending; otherwise discarding half the array is invalid.',
  'Zero-based indexing places 31 at final index 5 after 3 middle inspections (23 -> 38 -> 31).',
  'Always update low = mid + 1 or high = mid - 1 so boundaries strictly converge.',
  'Time complexity is O(log n) and iterative auxiliary space complexity is O(1).',
];

