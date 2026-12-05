import { useState } from 'react';
import { ArrowRight, BookOpen, Compass, Layers } from 'lucide-react';
import {
  OFFICIAL_CONCEPT_CARD,
  OFFICIAL_PRACTICE_PROBLEM,
  type ConceptCardData,
  type PracticeProblemData,
  type PublicRunState,
} from './shared/binarySearchData';
import {
  ApiError,
  requestSolution,
  sendLearnerMessage,
  startNewRun,
} from './services/api';
import { ConceptCardPanel } from './components/ConceptCardPanel';
import { TutorWorkspace } from './components/TutorWorkspace';

export default function App() {
  const [run, setRun] = useState<PublicRunState | null>(null);
  const [conceptCard, setConceptCard] = useState<ConceptCardData>(
    OFFICIAL_CONCEPT_CARD
  );
  const [practiceProblem, setPracticeProblem] = useState<PracticeProblemData>(
    OFFICIAL_PRACTICE_PROBLEM
  );
  const [isStartingRun, setIsStartingRun] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState<boolean>(false);

  const handleStartLearning = async () => {
    setErrorMessage(null);
    setSessionExpired(false);
    setIsStartingRun(true);
    try {
      const response = await startNewRun();
      setRun(response.run);
      setConceptCard(response.conceptCard);
      setPracticeProblem(response.practiceProblem);
      // Scroll smoothly to Practice Studio when starting from dashboard
      requestAnimationFrame(() => {
        document
          .getElementById('practice-studio')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not start a new learning session.'
      );
    } finally {
      setIsStartingRun(false);
    }
  };

  const handleSendMessage = async (message: string) => {
    if (!run) return;
    setErrorMessage(null);
    setSessionExpired(false);
    setIsSubmitting(true);
    try {
      const response = await sendLearnerMessage(run.runId, message);
      setRun(response.run);
    } catch (err) {
      if (err instanceof ApiError && err.isSessionExpired) {
        setSessionExpired(true);
      }
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to submit response. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRevealSolution = async () => {
    if (!run) return;
    setErrorMessage(null);
    setSessionExpired(false);
    setIsSubmitting(true);
    try {
      const response = await requestSolution(run.runId);
      setRun(response.run);
      const reduceMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          document
            .getElementById('written-solution')
            ?.scrollIntoView({
              behavior: reduceMotion ? 'auto' : 'smooth',
              block: 'start',
            });
        });
      });
    } catch (err) {
      if (err instanceof ApiError && err.isSessionExpired) {
        setSessionExpired(true);
      }
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to reveal the worked solution.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const sessionStatusText = !run
    ? 'Ready to start'
    : run.runStatus === 'completed'
      ? `Completed · ${run.understandingLabel}`
      : 'Active tutoring run';

  return (
    <div className="min-h-screen bg-[#100D1C] text-[#F8F7FC] flex flex-col">
      {/* Three-Zone Top Bar Contract */}
      <header className="border-b border-[#C4B5FD]/12 bg-[#100D1C]/95 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <a
            href="#overview"
            className="text-lg font-bold tracking-tight text-[#F8F7FC] whitespace-nowrap shrink-0"
          >
            MENTORA
          </a>

          {/* Zone 2: Clean Single-Line Navigation Links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#B8ADD9]"
          >
            <a
              href="#overview"
              className="hover:text-[#F8F7FC] transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#concept-card"
              className="hover:text-[#F8F7FC] transition-colors whitespace-nowrap shrink-0"
            >
              Concept Card
            </a>
            {run && (
              <a
                href="#practice-studio"
                className="hover:text-[#F8F7FC] transition-colors whitespace-nowrap shrink-0"
              >
                Practice Studio
              </a>
            )}
            {run?.summary && (
              <a
                href="#understanding-summary"
                className="hover:text-[#F8F7FC] transition-colors whitespace-nowrap shrink-0"
              >
                Summary
              </a>
            )}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleStartLearning}
              disabled={isStartingRun}
              className="px-4 py-2 rounded-xl bg-[#9B7BFF] hover:bg-[#8A66FF] text-[#100D1C] text-xs sm:text-sm font-semibold transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 min-h-[40px]"
            >
              {isStartingRun
                ? 'Starting...'
                : run
                  ? 'Start New Run'
                  : 'Start Learning'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
        {/* A. Landing / Learning Dashboard */}
        <section
          id="overview"
          aria-label="Learning Dashboard"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
        >
          {/* Welcome Introduction & Binary Search Challenge Card */}
          <div className="lg:col-span-8 rounded-2xl bg-[#191427] border border-[#C4B5FD]/15 p-6 sm:p-8 shadow-[0_14px_38px_rgba(6,4,14,0.4)] flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <p className="text-xs sm:text-sm font-medium text-[#C4B5FD]">
                MENTORA · AI Learning Companion · Teach, Don&apos;t Tell
              </p>
              <h1 className="text-[clamp(1.85rem,3.6vw,3rem)] font-bold tracking-tight text-[#F8F7FC] leading-[1.12] [text-wrap:balance]">
                Learn by thinking. Not by memorising.
              </h1>
              <p className="text-sm sm:text-base text-[#B8ADD9] leading-relaxed max-w-2xl">
                Explain your reasoning aloud, trace search boundaries step by
                step, and uncover misconceptions through Socratic questioning.
                MENTORA guides you with up to two progressive hints across three
                focused turns before revealing the complete reference trace.
              </p>
            </div>

            {/* Binary Search Challenge Card Callout */}
            <div className="rounded-xl bg-[#100D1C] border border-[#C4B5FD]/15 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-medium text-[#C4B5FD]">
                  <Layers className="w-4 h-4 text-[#9B7BFF]" aria-hidden="true" />
                  <span>Featured Challenge · Sorted Array Search</span>
                </div>
                <h2 className="text-base sm:text-lg font-semibold text-[#F8F7FC]">
                  {practiceProblem.title}
                </h2>
                <p className="text-xs sm:text-sm text-[#B8ADD9] font-mono tabular-nums">
                  Array: [{practiceProblem.array.join(', ')}] · Target:{' '}
                  {practiceProblem.target}
                </p>
              </div>

              <button
                type="button"
                onClick={handleStartLearning}
                disabled={isStartingRun}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#9B7BFF] hover:bg-[#8A66FF] text-[#100D1C] font-semibold text-sm transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 min-h-[44px]"
              >
                <span>
                  {isStartingRun
                    ? 'Preparing Session...'
                    : run
                      ? 'Restart Challenge'
                      : 'Start Learning'}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Learning Progress & Current Session Information */}
          <aside
            aria-label="Current Session Information"
            className="lg:col-span-4 rounded-2xl bg-[#191427] border border-[#C4B5FD]/15 p-6 shadow-[0_14px_38px_rgba(6,4,14,0.4)] flex flex-col justify-between gap-5"
          >
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F8F7FC]">
                <Compass className="w-4 h-4 text-[#9B7BFF]" aria-hidden="true" />
                <span>Current Session Information</span>
              </div>

              <dl className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3 py-2 border-b border-[#C4B5FD]/10">
                  <dt className="text-[#B8ADD9]">Status</dt>
                  <dd className="font-medium text-[#F8F7FC] text-right">
                    {sessionStatusText}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-3 py-2 border-b border-[#C4B5FD]/10">
                  <dt className="text-[#B8ADD9]">Turns Used</dt>
                  <dd className="font-mono tabular-nums font-semibold text-[#F8F7FC]">
                    {run ? `${run.turnCount} / ${run.maxTurns}` : '0 / 3'}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-3 py-2 border-b border-[#C4B5FD]/10">
                  <dt className="text-[#B8ADD9]">Progressive Hints</dt>
                  <dd className="font-mono tabular-nums font-semibold text-[#9B7BFF]">
                    {run ? `${run.hintCount} / ${run.maxHints}` : '0 / 2'}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-3 py-2 border-b border-[#C4B5FD]/10">
                  <dt className="text-[#B8ADD9]">Clarification</dt>
                  <dd className="font-mono tabular-nums text-[#C4B5FD]">
                    {run?.clarificationUsed ? '1 / 1 used' : '0 / 1 used'}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-3 py-1">
                  <dt className="text-[#B8ADD9]">Assessment</dt>
                  <dd className="font-medium text-[#C4B5FD] text-right">
                    {run?.understandingLabel ?? 'Pending completion'}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-xl bg-[#100D1C] border border-[#C4B5FD]/12 p-4 text-xs text-[#B8ADD9] leading-relaxed flex items-start gap-2.5">
              <BookOpen className="w-4 h-4 text-[#9B7BFF] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                No sign-in or personal data required. Session limits and
                assessments are enforced by the MENTORA server.
              </span>
            </div>
          </aside>
        </section>

        {/* Dashboard-level Error Feedback if Starting Fails */}
        {!run && errorMessage && (
          <div
            role="alert"
            className="rounded-xl bg-[#F87171]/10 border border-[#F87171]/35 px-4 py-3 text-sm text-[#FCA5A5]"
          >
            {errorMessage}
          </div>
        )}

        {/* Before Starting a Run, Show Official Concept Card on Dashboard */}
        {!run ? (
          <ConceptCardPanel conceptCard={conceptCard} defaultOpen={true} />
        ) : (
          <TutorWorkspace
            run={run}
            conceptCard={conceptCard}
            practiceProblem={practiceProblem}
            onSendMessage={handleSendMessage}
            onRevealSolution={handleRevealSolution}
            onStartNewRun={handleStartLearning}
            isSubmitting={isSubmitting}
            isStartingNewRun={isStartingRun}
            errorMessage={errorMessage}
            sessionExpired={sessionExpired}
          />
        )}
      </main>

      <footer className="border-t border-[#C4B5FD]/10 py-6 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-3 text-xs text-[#B8ADD9]">
          <span>MENTORA — AI Learning Companion</span>
          <span>Binary Search Socratic Tutoring · PromptWars</span>
        </div>
      </footer>
    </div>
  );
}
