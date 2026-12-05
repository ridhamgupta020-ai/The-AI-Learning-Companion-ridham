import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Eye,
  Paperclip,
  RefreshCw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  OFFICIAL_PRACTICE_PROBLEM,
  type ChatMessage,
  type ChatSession,
  type FeedbackRating,
} from '../shared/binarySearchData';
import { BinarySearchVisualizer } from './BinarySearchVisualizer';
import { MarkdownMessage } from './MarkdownMessage';
import { MentoraMark } from './MentoraMark';
import { UnderstandingSummaryCard } from './UnderstandingSummaryCard';
import { VideoExplanationSection } from './VideoExplanationSection';
import { WrittenSolutionCard } from './WrittenSolutionCard';

interface ChatConversationProps {
  chat: ChatSession | null;
  isSending: boolean;
  typingMessageId: string | null;
  speakingMessageId: string | null;
  onTypingComplete: () => void;
  onSelectSuggestion: (promptText: string) => Promise<void>;
  onStartChallenge: () => Promise<void>;
  onRegenerate: () => Promise<void>;
  onFeedback: (messageId: string, rating: FeedbackRating) => Promise<void>;
  onToggleSpeakMessage: (msg: ChatMessage) => Promise<void>;
  onRevealSolution: () => Promise<void>;
  showViewSolutionConfirm: boolean;
  onCancelViewSolutionConfirm: () => void;
  errorMessage: string | null;
  sessionExpired: boolean;
}

const WELCOME_PROMPTS: string[] = [
  'Explain Binary Search.',
  'Show me a complete solution.',
  'Explain with an example.',
  'Give me a video explanation.',
];

function AnimatedMarkdown({
  content,
  animate,
  onDone,
}: {
  content: string;
  animate: boolean;
  onDone: () => void;
}) {
  const [visibleLength, setVisibleLength] = useState<number>(
    animate ? 0 : content.length
  );

  useEffect(() => {
    if (!animate) {
      setVisibleLength(content.length);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setVisibleLength(content.length);
      onDone();
      return;
    }

    setVisibleLength(0);
    const stepSize = Math.max(8, Math.ceil(content.length / 36));
    const timer = window.setInterval(() => {
      setVisibleLength((prev) => {
        const next = prev + stepSize;
        if (next >= content.length) {
          window.clearInterval(timer);
          onDone();
          return content.length;
        }
        return next;
      });
    }, 20);

    return () => window.clearInterval(timer);
  }, [animate, content, onDone]);

  const displayed =
    visibleLength >= content.length ? content : content.slice(0, visibleLength);

  return <MarkdownMessage content={displayed} />;
}

export function ChatConversation({
  chat,
  isSending,
  typingMessageId,
  speakingMessageId,
  onTypingComplete,
  onSelectSuggestion,
  onStartChallenge,
  onRegenerate,
  onFeedback,
  onToggleSpeakMessage,
  onRevealSolution,
  showViewSolutionConfirm,
  onCancelViewSolutionConfirm,
  errorMessage,
  sessionExpired,
}: ChatConversationProps) {
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const messages = chat?.messages ?? [];
  const isSocraticActive =
    chat?.mode === 'socratic_challenge' &&
    chat?.runState?.runStatus === 'active';

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    bottomRef.current?.scrollIntoView({
      behavior: prefersReduced ? 'auto' : 'smooth',
      block: 'end',
    });
  }, [messages.length, isSending]);

  const handleCopyMessage = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedMsgId(msg.id);
      window.setTimeout(() => setCopiedMsgId(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  // Welcome Screen when no conversation or empty open chat
  if (!chat || messages.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-10">
        <div className="w-full max-w-2xl mx-auto text-center space-y-8">
          <div className="space-y-3">
            <div className="inline-flex items-center justify-center">
              <MentoraMark size={40} />
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#202123]">
              What would you like to learn today?
            </h1>
            <p className="text-sm sm:text-base text-[#6E6E80]">
              Your personal Binary Search AI Tutor.
            </p>
          </div>

          {/* 4 Required Suggestion Prompts */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
            {WELCOME_PROMPTS.map((promptText) => (
              <button
                key={promptText}
                type="button"
                disabled={isSending}
                onClick={() => void onSelectSuggestion(promptText)}
                className="p-4 rounded-xl bg-white border border-[#E5E7EB] hover:bg-[#F7F7F8] hover:border-[#D1D5DB] text-sm font-medium text-[#202123] transition-colors text-left disabled:opacity-50"
              >
                {promptText}
              </button>
            ))}
          </div>

          <div className="pt-1">
            <button
              type="button"
              disabled={isSending}
              onClick={() => void onStartChallenge()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F7F7F8] border border-[#E5E7EB] hover:bg-[#ECECF1] text-xs sm:text-sm font-medium text-[#374151] transition-colors disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4 text-[#10A37F]" aria-hidden="true" />
              <span>Start 3-Turn Socratic Assessment</span>
            </button>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-xs sm:text-sm text-[#B91C1C]"
            >
              {errorMessage}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-6">
      <div className="w-full max-w-3xl mx-auto space-y-7">
        {/* Inline View Solution Confirmation Banner during Active 3-Turn Run */}
        {isSocraticActive && showViewSolutionConfirm && (
          <div
            role="alertdialog"
            aria-label="Confirm View Solution"
            className="rounded-xl bg-[#FFFBEB] border border-[#F59E0B]/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="text-xs sm:text-sm text-[#78350F] leading-relaxed">
              Viewing the full solution will immediately end this learning
              session and set the assessment to{' '}
              <span className="font-semibold">Getting Started</span>.
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onCancelViewSolutionConfirm}
                disabled={isSending}
                className="px-3 py-1.5 rounded-lg bg-white border border-[#E5E7EB] text-xs font-medium text-[#374151] hover:bg-[#F7F7F8]"
              >
                Continue Thinking
              </button>
              <button
                type="button"
                onClick={() => void onRevealSolution()}
                disabled={isSending}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#202123] text-white text-xs font-medium hover:bg-[#343541]"
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Confirm View Solution</span>
              </button>
            </div>
          </div>
        )}

        {messages.map((msg, index) => {
          const isLastAssistant =
            msg.role === 'assistant' && index === messages.length - 1;
          const isTypingThis = typingMessageId === msg.id;

          if (msg.role === 'user') {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl bg-[#F4F4F4] border border-[#E5E7EB]/80 px-4 py-2.5 text-[15px] text-[#202123] leading-relaxed space-y-1.5">
                  {msg.attachment && (
                    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-white border border-[#E5E7EB] text-xs text-[#565869]">
                      <Paperclip className="w-3 h-3" aria-hidden="true" />
                      <span>{msg.attachment.name}</span>
                    </div>
                  )}
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                </div>
              </div>
            );
          }

          return (
            <article key={msg.id} className="flex items-start gap-3 sm:gap-4">
              <div className="mt-0.5 shrink-0">
                <MentoraMark size={26} />
              </div>

              <div className="flex-1 min-w-0 space-y-4">
                {/* Fallback notice when built-in guide or rule fallback ran */}
                {msg.isFallback && (
                  <div className="rounded-lg bg-[#FFFBEB] border border-[#F59E0B]/35 px-3.5 py-2 flex items-start gap-2 text-xs text-[#92400E]">
                    <AlertTriangle
                      className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#D97706]"
                      aria-hidden="true"
                    />
                    <span>
                      {msg.fallbackNotice ||
                        'Fallback mode was used while the Gemini AI service was unavailable.'}
                    </span>
                  </div>
                )}

                {/* Hint / Socratic tag when in 3-turn challenge */}
                {msg.hintNumber && (
                  <div className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-[#F7F7F8] border border-[#E5E7EB] text-xs font-medium text-[#374151]">
                    Hint {msg.hintNumber} of 2
                  </div>
                )}

                {/* Main Markdown + Code Blocks */}
                <AnimatedMarkdown
                  content={msg.content}
                  animate={isTypingThis}
                  onDone={onTypingComplete}
                />

                {/* Inline Understanding Summary (on 3-turn completion) */}
                {msg.summary && (
                  <UnderstandingSummaryCard
                    summary={msg.summary}
                    solution={msg.solution ?? null}
                    onStartNewRun={() => void onStartChallenge()}
                  />
                )}

                {/* Inline Interactive Array & Pointer Visualiser */}
                {msg.showVisualizer && (
                  <BinarySearchVisualizer
                    array={OFFICIAL_PRACTICE_PROBLEM.array}
                    target={OFFICIAL_PRACTICE_PROBLEM.target}
                    runStatus={msg.solution ? 'completed' : 'active'}
                    solution={msg.solution ?? null}
                  />
                )}

                {/* Inline Written Solution */}
                {msg.showWrittenSolution && msg.solution && (
                  <WrittenSolutionCard solution={msg.solution} />
                )}

                {/* Inline Video Explanation Player */}
                {msg.showVideo && (
                  <VideoExplanationSection
                    externalVideoUrl={chat.runState?.externalVideoUrl}
                  />
                )}

                {/* Message Action Row: Copy, Regenerate, Like, Dislike */}
                <div className="flex flex-wrap items-center gap-1 pt-1 text-[#6E6E80]">
                  <button
                    type="button"
                    onClick={() => void handleCopyMessage(msg)}
                    aria-label="Copy response"
                    title="Copy response"
                    className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs hover:text-[#202123] hover:bg-[#F7F7F8] transition-colors"
                  >
                    {copiedMsgId === msg.id ? (
                      <>
                        <Check
                          className="w-3.5 h-3.5 text-[#10A37F]"
                          aria-hidden="true"
                        />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void onToggleSpeakMessage(msg)}
                    aria-label={
                      speakingMessageId === msg.id
                        ? 'Stop reading aloud'
                        : 'Listen to response'
                    }
                    title={
                      speakingMessageId === msg.id
                        ? 'Stop reading aloud'
                        : 'Listen to response'
                    }
                    className={`inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs transition-colors ${
                      speakingMessageId === msg.id
                        ? 'text-[#10A37F] bg-[#ECFDF5]'
                        : 'hover:text-[#202123] hover:bg-[#F7F7F8]'
                    }`}
                  >
                    {speakingMessageId === msg.id ? (
                      <>
                        <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Stop</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Listen</span>
                      </>
                    )}
                  </button>

                  {isLastAssistant && !isSocraticActive && (
                    <button
                      type="button"
                      onClick={() => void onRegenerate()}
                      disabled={isSending}
                      aria-label="Regenerate response"
                      title="Regenerate response"
                      className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs hover:text-[#202123] hover:bg-[#F7F7F8] disabled:opacity-40 transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Regenerate</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      void onFeedback(
                        msg.id,
                        msg.feedback === 'like' ? null : 'like'
                      )
                    }
                    aria-label="Like response"
                    aria-pressed={msg.feedback === 'like'}
                    title="Good response"
                    className={`p-1.5 rounded-lg transition-colors ${
                      msg.feedback === 'like'
                        ? 'text-[#10A37F] bg-[#ECFDF5]'
                        : 'hover:text-[#202123] hover:bg-[#F7F7F8]'
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void onFeedback(
                        msg.id,
                        msg.feedback === 'dislike' ? null : 'dislike'
                      )
                    }
                    aria-label="Dislike response"
                    aria-pressed={msg.feedback === 'dislike'}
                    title="Needs improvement"
                    className={`p-1.5 rounded-lg transition-colors ${
                      msg.feedback === 'dislike'
                        ? 'text-[#DC2626] bg-[#FEF2F2]'
                        : 'hover:text-[#202123] hover:bg-[#F7F7F8]'
                    }`}
                  >
                    <ThumbsDown className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}

        {/* Thinking / Typing Indicator while awaiting response */}
        {isSending && (
          <div className="flex items-start gap-3 sm:gap-4" aria-live="polite">
            <div className="mt-0.5 shrink-0">
              <MentoraMark size={26} />
            </div>
            <div className="py-1.5 text-sm text-[#6E6E80]">
              Thinking through Binary Search...
            </div>
          </div>
        )}

        {/* API Error Callout */}
        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-[#B91C1C]"
          >
            <span>{errorMessage}</span>
            {sessionExpired && (
              <button
                type="button"
                onClick={() => void onStartChallenge()}
                className="px-3 py-1.5 rounded-lg bg-[#202123] text-white text-xs font-medium hover:bg-[#343541]"
              >
                Start New Challenge
              </button>
            )}
          </div>
        )}

        <div ref={bottomRef} className="h-2" />
      </div>
    </div>
  );
}
