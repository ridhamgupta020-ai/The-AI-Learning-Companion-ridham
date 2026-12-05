import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  Loader2,
  RotateCcw,
  Send,
} from 'lucide-react';
import type {
  ConceptCardData,
  ConversationEntry,
  PracticeProblemData,
  PublicRunState,
} from '../shared/binarySearchData';
import { BinarySearchVisualizer } from './BinarySearchVisualizer';
import { ConceptCardPanel } from './ConceptCardPanel';
import { UnderstandingSummaryCard } from './UnderstandingSummaryCard';
import { VideoExplanationSection } from './VideoExplanationSection';
import { WrittenSolutionCard } from './WrittenSolutionCard';

interface TutorWorkspaceProps {
  run: PublicRunState;
  conceptCard: ConceptCardData;
  practiceProblem: PracticeProblemData;
  onSendMessage: (message: string) => Promise<void>;
  onRevealSolution: () => Promise<void>;
  onStartNewRun: () => Promise<void>;
  isSubmitting: boolean;
  isStartingNewRun: boolean;
  errorMessage: string | null;
  sessionExpired?: boolean;
}

function formatEntryTag(entry: ConversationEntry): string {
  if (entry.role === 'learner') {
    return `Learner · Turn ${entry.turnNumber}`;
  }
  switch (entry.action) {
    case 'prompt':
      return 'MENTORA · Initial Prompt';
    case 'clarify':
      return 'MENTORA · Neutral Clarification';
    case 'hint':
      return `MENTORA · Hint ${entry.hintNumber ?? 1} of 2`;
    case 'redirect':
      return entry.assessment === 'injection'
        ? 'MENTORA · Guardrail Redirect'
        : 'MENTORA · Topic Redirect';
    case 'summary':
      return 'MENTORA · Assessment Complete';
    case 'solution':
      return 'MENTORA · Worked Solution';
    default:
      return 'MENTORA';
  }
}

export function TutorWorkspace({
  run,
  conceptCard,
  practiceProblem,
  onSendMessage,
  onRevealSolution,
  onStartNewRun,
  isSubmitting,
  isStartingNewRun,
  errorMessage,
  sessionExpired = false,
}: TutorWorkspaceProps) {
  const [draft, setDraft] = useState<string>('');
  const [confirmingSolution, setConfirmingSolution] = useState<boolean>(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [run.conversationHistory.length, isSubmitting]);

  const isCompleted = run.runStatus === 'completed';

  useEffect(() => {
    setConfirmingSolution(false);
  }, [run.runId, isCompleted]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCompleted || isSubmitting) return;
    setConfirmingSolution(false);
    const messageToSend = draft;
    setDraft('');
    await onSendMessage(messageToSend);
  };

  const handleConfirmViewSolution = async () => {
    if (isCompleted || isSubmitting) return;
    setConfirmingSolution(false);
    await onRevealSolution();
  };

  return (
    <section
      id="practice-studio"
      aria-label="Interactive AI Tutor Workspace"
      className="space-y-6"
    >
      {/* Always-Visible Practice Problem & Server-Enforced Session Bar */}
      <div className="rounded-2xl bg-[#191427] border border-[#C4B5FD]/15 p-5 sm:p-6 shadow-[0_12px_32px_rgba(6,4,14,0.35)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-[#C4B5FD]">
              Practice Problem · Zero-Indexed Sorted Array
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[#F8F7FC]">
              {practiceProblem.title}
            </h2>
            <p className="text-sm text-[#B8ADD9] max-w-3xl">
              {practiceProblem.prompt}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums text-xs sm:text-sm bg-[#100D1C] border border-[#C4B5FD]/15 rounded-xl px-4 py-3 shrink-0">
            <div>
              <span className="text-[#B8ADD9]">Turns </span>
              <span className="font-semibold text-[#F8F7FC]">
                {run.turnCount}/{run.maxTurns}
              </span>
            </div>
            <span className="text-[#C4B5FD]/30" aria-hidden="true">
              |
            </span>
            <div>
              <span className="text-[#B8ADD9]">Hints </span>
              <span className="font-semibold text-[#9B7BFF]">
                {run.hintCount}/{run.maxHints}
              </span>
            </div>
            <span className="text-[#C4B5FD]/30" aria-hidden="true">
              |
            </span>
            <div>
              <span className="text-[#B8ADD9]">Clarification </span>
              <span className="font-semibold text-[#C4B5FD]">
                {run.clarificationUsed ? 1 : 0}/{run.maxClarifications}
              </span>
            </div>
          </div>
        </div>

        {/* Always Visible Array + Target Reference Strip */}
        <div className="mt-4 pt-4 border-t border-[#C4B5FD]/10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm font-mono tabular-nums">
          <div className="text-[#F8F7FC]">
            <span className="text-[#B8ADD9]">Array: </span>[
            {practiceProblem.array.join(', ')}]
          </div>
          <div className="text-[#C4B5FD]">
            <span className="text-[#B8ADD9]">Target: </span>
            <span className="font-semibold text-[#9B7BFF]">
              {practiceProblem.target}
            </span>
          </div>
        </div>
      </div>

      {/* Two-Zone Sandbox Layout: Visual Stage (Left 7 cols) + AI Tutor (Right 5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone: Interactive Visualisation + Understanding Summary + Concept Card */}
        <div className="lg:col-span-7 space-y-6">
          <BinarySearchVisualizer
            array={practiceProblem.array}
            target={practiceProblem.target}
            runStatus={run.runStatus}
            solution={run.solution}
          />

          {isCompleted && run.summary && (
            <UnderstandingSummaryCard
              summary={run.summary}
              solution={run.solution}
              onStartNewRun={onStartNewRun}
              isStartingNewRun={isStartingNewRun}
            />
          )}

          {isCompleted && run.solution && (
            <>
              <WrittenSolutionCard solution={run.solution} />
              <VideoExplanationSection
                externalVideoUrl={run.externalVideoUrl}
              />
            </>
          )}

          <ConceptCardPanel conceptCard={conceptCard} defaultOpen={false} />
        </div>

        {/* Right Zone: Conversational Socratic AI Tutor */}
        <div className="lg:col-span-5 rounded-2xl bg-[#191427] border border-[#C4B5FD]/15 shadow-[0_12px_32px_rgba(6,4,14,0.35)] flex flex-col overflow-hidden lg:sticky lg:top-6">
          {/* Tutor Header */}
          <div className="px-5 py-4 border-b border-[#C4B5FD]/12 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-[#F8F7FC]">
                Interactive AI Tutor
              </h3>
              <p className="text-xs text-[#B8ADD9]">
                {isCompleted
                  ? `Session ended · ${run.understandingLabel}`
                  : `Turn ${run.turnCount} of ${run.maxTurns} completed`}
              </p>
            </div>
            <button
              type="button"
              onClick={onStartNewRun}
              disabled={isStartingNewRun}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#100D1C] border border-[#C4B5FD]/20 text-xs font-medium text-[#C4B5FD] hover:text-white hover:border-[#9B7BFF]/50 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 min-h-[36px]"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>New Run</span>
            </button>
          </div>

          {/* Conversation History */}
          <div
            ref={scrollContainerRef}
            className="p-5 space-y-4 max-h-[460px] min-h-[300px] overflow-y-auto"
          >
            {run.conversationHistory.map((entry) => {
              const isLearner = entry.role === 'learner';
              return (
                <div
                  key={entry.id}
                  className={`flex flex-col ${
                    isLearner ? 'items-end' : 'items-start'
                  }`}
                >
                  <div className="text-[11px] font-medium text-[#B8ADD9] mb-1 px-1">
                    {formatEntryTag(entry)}
                  </div>
                  <div
                    className={`max-w-[92%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      isLearner
                        ? 'bg-[#9B7BFF]/18 border border-[#9B7BFF]/35 text-[#F8F7FC]'
                        : 'bg-[#100D1C] border border-[#C4B5FD]/15 text-[#F8F7FC]'
                    }`}
                  >
                    {entry.isFallback && (
                      <div className="mb-2 pb-2 border-b border-[#FBBF24]/25 flex items-start gap-2 text-xs text-[#FDE68A]">
                        <AlertTriangle
                          className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#FBBF24]"
                          aria-hidden="true"
                        />
                        <span>
                          {entry.fallbackNotice ||
                            'Fallback mode: Rule-based tutor response.'}
                        </span>
                      </div>
                    )}
                    {entry.content}
                  </div>
                </div>
              );
            })}

            {isSubmitting && (
              <div className="flex items-start">
                <div className="rounded-2xl px-4 py-3 bg-[#100D1C] border border-[#C4B5FD]/15 text-sm text-[#C4B5FD] inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#9B7BFF]" aria-hidden="true" />
                  <span>Evaluating your reasoning...</span>
                </div>
              </div>
            )}
          </div>

          {/* Error Alert */}
          {errorMessage && (
            <div
              role="alert"
              className="mx-5 mb-3 rounded-xl bg-[#F87171]/10 border border-[#F87171]/35 px-3.5 py-2.5 text-xs text-[#FCA5A5] flex flex-wrap items-center justify-between gap-2.5"
            >
              <span>{errorMessage}</span>
              {sessionExpired && (
                <button
                  type="button"
                  onClick={onStartNewRun}
                  disabled={isStartingNewRun}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#9B7BFF] hover:bg-[#8A66FF] text-[#100D1C] font-semibold text-xs transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isStartingNewRun ? 'Restarting...' : 'Start New Run'}</span>
                </button>
              )}
            </div>
          )}

          {/* Input & Controls */}
          <form
            onSubmit={handleSubmit}
            className="p-4 sm:p-5 border-t border-[#C4B5FD]/12 bg-[#141021] space-y-3"
          >
            <div>
              <label htmlFor="learner-response" className="sr-only">
                Your Binary Search explanation and trace
              </label>
              <textarea
                id="learner-response"
                rows={4}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                disabled={isCompleted || isSubmitting}
                maxLength={2000}
                placeholder={
                  isCompleted
                    ? 'This run is complete. Click Start New Run to practice again.'
                    : 'Explain how Binary Search finds 31, including low, high, mid updates and the final index...'
                }
                className="w-full rounded-xl bg-[#100D1C] border border-[#C4B5FD]/20 px-3.5 py-3 text-sm text-[#F8F7FC] placeholder:text-[#B8ADD9]/55 focus:outline-none focus:border-[#9B7BFF] focus:ring-2 focus:ring-[#9B7BFF]/25 disabled:opacity-55 resize-none"
              />
              <div className="mt-1 flex items-center justify-between text-[11px] text-[#B8ADD9]">
                <span>Every submission counts as 1 of 3 turns.</span>
                <span className="font-mono tabular-nums">
                  {draft.length}/2000
                </span>
              </div>
            </div>

            {isCompleted ? (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onStartNewRun}
                  disabled={isStartingNewRun}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#9B7BFF] hover:bg-[#8A66FF] text-[#100D1C] font-semibold text-sm transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {isStartingNewRun ? 'Resetting...' : 'Start New Run'}
                  </span>
                </button>
              </div>
            ) : confirmingSolution ? (
              <div
                role="region"
                aria-label="Confirm View Solution"
                className="rounded-xl bg-[#100D1C] border border-[#FBBF24]/35 p-3.5 space-y-3"
              >
                <p className="text-xs sm:text-sm text-[#F8F7FC] leading-relaxed">
                  End this session and view the solution? This uses 1 turn and
                  assigns <span className="font-semibold text-[#FBBF24]">Getting Started</span>.
                </p>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmingSolution(false)}
                    disabled={isSubmitting}
                    className="px-3.5 py-2 rounded-xl bg-[#191427] border border-[#C4B5FD]/25 text-xs sm:text-sm font-medium text-[#C4B5FD] hover:text-white transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 min-h-[44px]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmViewSolution}
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9B7BFF] hover:bg-[#8A66FF] text-[#100D1C] font-semibold text-xs sm:text-sm transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 min-h-[44px]"
                  >
                    <Eye className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {isSubmitting ? 'Loading...' : 'Confirm View Solution'}
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmingSolution(true)}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#191427] border border-[#C4B5FD]/25 text-xs sm:text-sm font-medium text-[#C4B5FD] hover:text-white hover:border-[#9B7BFF]/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  <Eye className="w-4 h-4" aria-hidden="true" />
                  <span>View Solution</span>
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#9B7BFF] hover:bg-[#8A66FF] text-[#100D1C] font-semibold text-sm transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>{isSubmitting ? 'Submitting...' : 'Submit'}</span>
                </button>
              </div>
            )}
          </form>
        </div>
      </div>
    </section>
  );
}
