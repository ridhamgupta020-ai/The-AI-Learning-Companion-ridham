import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Film,
  Pause,
  Play,
  RotateCcw,
  Subtitles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BINARY_SEARCH_KEY_POINTS,
  BINARY_SEARCH_VIDEO_CHAPTERS,
  BINARY_SEARCH_VIDEO_DURATION_SEC,
  BINARY_SEARCH_VIDEO_TITLE,
  OFFICIAL_PRACTICE_PROBLEM,
} from '../shared/binarySearchData';

interface VideoExplanationSectionProps {
  externalVideoUrl?: string | null;
}

type ResolvedVideoSource =
  | { kind: 'embed'; embedUrl: string; rawUrl: string }
  | { kind: 'direct'; videoUrl: string }
  | null;

function resolveTrustedVideoSource(rawInput?: string | null): ResolvedVideoSource {
  if (!rawInput || !rawInput.trim()) return null;
  try {
    const parsed = new URL(rawInput.trim());
    if (parsed.protocol !== 'https:') return null;

    const host = parsed.hostname.toLowerCase();
    if (/\.(mp4|webm|ogg)$/i.test(parsed.pathname)) {
      return { kind: 'direct', videoUrl: parsed.toString() };
    }

    // Trusted YouTube formats -> privacy-enhanced embed
    if (
      host === 'www.youtube.com' ||
      host === 'youtube.com' ||
      host === 'www.youtube-nocookie.com'
    ) {
      let videoId = parsed.searchParams.get('v');
      if (!videoId && parsed.pathname.startsWith('/embed/')) {
        videoId = parsed.pathname.split('/embed/')[1]?.split('/')[0] ?? null;
      }
      if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
        return {
          kind: 'embed',
          embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
          rawUrl: parsed.toString(),
        };
      }
    }

    if (host === 'youtu.be') {
      const videoId = parsed.pathname.replace(/^\//, '').split('/')[0];
      if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
        return {
          kind: 'embed',
          embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
          rawUrl: parsed.toString(),
        };
      }
    }

    // Trusted Vimeo formats
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const segments = parsed.pathname.split('/').filter(Boolean);
      const vimeoId = segments[segments.length - 1];
      if (vimeoId && /^\d{5,15}$/.test(vimeoId)) {
        return {
          kind: 'embed',
          embedUrl: `https://player.vimeo.com/video/${vimeoId}`,
          rawUrl: parsed.toString(),
        };
      }
    }

    return null;
  } catch {
    return null;
  }
}

function formatTime(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatVttTimestamp(seconds: number): string {
  const mins = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const secs = Math.floor(seconds % 60)
    .toString()
    .padStart(2, '0');
  return `00:${mins}:${secs}.000`;
}

function buildWebVttDataUrl(): string {
  const cues = BINARY_SEARCH_VIDEO_CHAPTERS.map(
    (ch) =>
      `${ch.id}\n${formatVttTimestamp(ch.startSec)} --> ${formatVttTimestamp(
        ch.endSec
      )}\n${ch.caption}`
  ).join('\n\n');
  return `data:text/vtt;charset=utf-8,${encodeURIComponent(`WEBVTT\n\n${cues}\n`)}`;
}

export function VideoExplanationSection({
  externalVideoUrl,
}: VideoExplanationSectionProps) {
  const configuredEnvUrl = import.meta.env.VITE_BINARY_SEARCH_VIDEO_URL as
    | string
    | undefined;
  const trustedExternal = useMemo(
    () => resolveTrustedVideoSource(configuredEnvUrl || externalVideoUrl),
    [configuredEnvUrl, externalVideoUrl]
  );

  // Priority 1: Validated external video when configured; Priority 2: Built-in animated walkthrough
  const [preferAnimated, setPreferAnimated] = useState<boolean>(
    !trustedExternal
  );
  const [externalError, setExternalError] = useState<boolean>(false);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [showCaptions, setShowCaptions] = useState<boolean>(true);
  const [narrationEnabled, setNarrationEnabled] = useState<boolean>(false);
  const [showTranscript, setShowTranscript] = useState<boolean>(true);
  const [embedKey, setEmbedKey] = useState<number>(0);

  const directVideoRef = useRef<HTMLVideoElement | null>(null);
  const lastSpokenChapterRef = useRef<number | null>(null);

  const speechSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  const usingExternal = Boolean(trustedExternal) && !preferAnimated && !externalError;

  const activeChapter = useMemo(() => {
    const found = BINARY_SEARCH_VIDEO_CHAPTERS.find(
      (ch) => currentTime >= ch.startSec && currentTime < ch.endSec
    );
    return (
      found ??
      BINARY_SEARCH_VIDEO_CHAPTERS[BINARY_SEARCH_VIDEO_CHAPTERS.length - 1]
    );
  }, [currentTime]);

  // Playback timer for animated walkthrough
  useEffect(() => {
    if (!isPlaying || usingExternal) return;
    const interval = window.setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + 0.25;
        if (next >= BINARY_SEARCH_VIDEO_DURATION_SEC) {
          setIsPlaying(false);
          return BINARY_SEARCH_VIDEO_DURATION_SEC;
        }
        return next;
      });
    }, 250);
    return () => window.clearInterval(interval);
  }, [isPlaying, usingExternal]);

  // Optional browser speech narration synchronized to chapter transitions
  useEffect(() => {
    if (!speechSupported) return;
    if (!isPlaying || !narrationEnabled || usingExternal) {
      window.speechSynthesis.cancel();
      if (!isPlaying) {
        lastSpokenChapterRef.current = null;
      }
      return;
    }

    if (lastSpokenChapterRef.current !== activeChapter.id) {
      lastSpokenChapterRef.current = activeChapter.id;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(activeChapter.narration);
      utterance.rate = 1.0;
      window.speechSynthesis.speak(utterance);
    }
  }, [
    activeChapter.id,
    activeChapter.narration,
    isPlaying,
    narrationEnabled,
    speechSupported,
    usingExternal,
  ]);

  // Clean up speech synthesis on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleTogglePlay = () => {
    if (usingExternal && trustedExternal?.kind === 'direct' && directVideoRef.current) {
      if (directVideoRef.current.paused) {
        void directVideoRef.current.play();
        setIsPlaying(true);
      } else {
        directVideoRef.current.pause();
        setIsPlaying(false);
      }
      return;
    }

    if (currentTime >= BINARY_SEARCH_VIDEO_DURATION_SEC) {
      setCurrentTime(0);
      lastSpokenChapterRef.current = null;
      setIsPlaying(true);
      return;
    }
    setIsPlaying((prev) => !prev);
  };

  const handleWatchAgain = () => {
    if (usingExternal) {
      if (trustedExternal?.kind === 'direct' && directVideoRef.current) {
        directVideoRef.current.currentTime = 0;
        void directVideoRef.current.play();
        setIsPlaying(true);
      } else {
        setEmbedKey((k) => k + 1);
      }
      return;
    }

    if (speechSupported) {
      window.speechSynthesis.cancel();
    }
    lastSpokenChapterRef.current = null;
    setCurrentTime(0);
    setIsPlaying(true);
  };

  const handleSeek = (seconds: number) => {
    const clamped = Math.max(
      0,
      Math.min(BINARY_SEARCH_VIDEO_DURATION_SEC - 0.1, seconds)
    );
    if (speechSupported) {
      window.speechSynthesis.cancel();
    }
    lastSpokenChapterRef.current = null;
    setCurrentTime(clamped);
  };

  const vttUrl = useMemo(() => buildWebVttDataUrl(), []);
  const progressPct = Math.min(
    100,
    (currentTime / BINARY_SEARCH_VIDEO_DURATION_SEC) * 100
  );

  return (
    <section
      id="video-explanation"
      aria-label="Watch the Video Explanation"
      className="rounded-2xl bg-[#191427] border border-[#C4B5FD]/20 p-5 sm:p-6 shadow-[0_14px_36px_rgba(6,4,14,0.4)] space-y-6"
    >
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-[#C4B5FD]">
            <Film className="w-4 h-4 text-[#9B7BFF]" aria-hidden="true" />
            <span>Visual Concept &amp; Walkthrough Player</span>
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-[#F8F7FC]">
            Watch the Video Explanation
          </h3>
          <p className="text-xs sm:text-sm text-[#B8ADD9]">
            {BINARY_SEARCH_VIDEO_TITLE}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-[#C4B5FD] bg-[#100D1C] border border-[#C4B5FD]/15 rounded-xl px-3 py-2">
            <Clock className="w-3.5 h-3.5 text-[#9B7BFF]" aria-hidden="true" />
            <span>
              Duration {formatTime(BINARY_SEARCH_VIDEO_DURATION_SEC)}
            </span>
          </div>

          {trustedExternal && !externalError && (
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setPreferAnimated((prev) => !prev);
              }}
              className="px-3 py-2 rounded-xl bg-[#100D1C] border border-[#C4B5FD]/20 text-xs font-medium text-[#C4B5FD] hover:text-white hover:border-[#9B7BFF]/60 transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
            >
              {usingExternal
                ? 'Switch to Animated Trace'
                : 'Watch External Video'}
            </button>
          )}
        </div>
      </div>

      {/* Video Player Viewport */}
      {usingExternal && trustedExternal ? (
        <div className="space-y-3">
          <div className="rounded-2xl overflow-hidden bg-[#100D1C] border border-[#C4B5FD]/20 aspect-video">
            {trustedExternal.kind === 'embed' ? (
              <iframe
                key={embedKey}
                src={trustedExternal.embedUrl}
                title={BINARY_SEARCH_VIDEO_TITLE}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                referrerPolicy="no-referrer"
              />
            ) : (
              <video
                ref={directVideoRef}
                src={trustedExternal.videoUrl}
                controls
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onError={() => setExternalError(true)}
                className="w-full h-full object-contain bg-[#100D1C]"
              >
                <track
                  kind="captions"
                  src={vttUrl}
                  srcLang="en"
                  label="English captions"
                  default
                />
              </video>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[#B8ADD9]">
              External educational video configured.
            </span>
            <button
              type="button"
              onClick={handleWatchAgain}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#100D1C] border border-[#C4B5FD]/20 text-xs font-medium text-[#C4B5FD] hover:text-white transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Watch Again</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#100D1C] border border-[#C4B5FD]/20 overflow-hidden">
          {/* Animated Video Canvas */}
          <div className="p-4 sm:p-6 space-y-5">
            {/* Top Chapter Overlay Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs sm:text-sm font-semibold text-[#9B7BFF]">
                {activeChapter.title}
              </div>
              <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-[#C4B5FD]">
                {activeChapter.complexityNote && (
                  <span className="text-[#34D399] font-semibold">
                    {activeChapter.complexityNote}
                  </span>
                )}
                <span>Target: {OFFICIAL_PRACTICE_PROBLEM.target}</span>
              </div>
            </div>

            {/* Animated Array & Pointers */}
            <div className="overflow-x-auto pb-1">
              <div className="grid grid-cols-9 gap-1.5 sm:gap-2 min-w-[540px]">
                {OFFICIAL_PRACTICE_PROBLEM.array.map((value, idx) => {
                  const inRange =
                    idx >= activeChapter.low && idx <= activeChapter.high;
                  const isMid = activeChapter.mid === idx;
                  const isLow = activeChapter.low === idx;
                  const isHigh = activeChapter.high === idx;
                  const isTargetMatch =
                    activeChapter.found && isMid && value === 31;

                  const pointers: string[] = [];
                  if (isLow) pointers.push('low');
                  if (isMid) pointers.push('mid');
                  if (isHigh) pointers.push('high');

                  let boxClasses =
                    'bg-[#191427]/50 border-[#C4B5FD]/10 text-[#B8ADD9]/40';
                  if (isTargetMatch) {
                    boxClasses =
                      'bg-[#34D399]/18 border-[#34D399] text-[#F8F7FC] scale-[1.03]';
                  } else if (isMid) {
                    boxClasses =
                      'bg-[#9B7BFF]/25 border-[#9B7BFF] text-[#F8F7FC] scale-[1.03]';
                  } else if (inRange) {
                    boxClasses =
                      'bg-[#231C38] border-[#C4B5FD]/35 text-[#F8F7FC]';
                  }

                  return (
                    <div key={idx} className="flex flex-col items-center">
                      <div className="h-5 flex items-center justify-center mb-1">
                        {pointers.length > 0 && (
                          <span
                            className={`font-mono text-[11px] font-semibold whitespace-nowrap ${
                              isTargetMatch
                                ? 'text-[#34D399]'
                                : isMid
                                  ? 'text-[#9B7BFF]'
                                  : 'text-[#C4B5FD]'
                            }`}
                          >
                            {pointers.join(' · ')}
                          </span>
                        )}
                      </div>
                      <div
                        className={`w-full rounded-xl border px-1.5 py-3 flex flex-col items-center justify-center transition-all duration-300 ${boxClasses}`}
                      >
                        <span className="font-mono tabular-nums text-base sm:text-lg font-semibold leading-none">
                          {value}
                        </span>
                        <span className="font-mono tabular-nums text-[10px] mt-1.5 opacity-80">
                          idx {idx}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Live Comparison Callout */}
            <div className="rounded-xl bg-[#191427] border border-[#C4B5FD]/15 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
              <div className="flex items-center gap-2 font-medium text-[#F8F7FC]">
                {activeChapter.found && (
                  <CheckCircle2
                    className="w-4 h-4 text-[#34D399] shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span>{activeChapter.comparisonText}</span>
              </div>
              <div className="font-mono tabular-nums text-xs text-[#C4B5FD]">
                low={activeChapter.low} · high={activeChapter.high}
                {activeChapter.mid !== null ? ` · mid=${activeChapter.mid}` : ''}
              </div>
            </div>

            {/* Synchronized Subtitles / Captions Bar */}
            {showCaptions && (
              <div
                aria-live="polite"
                className="rounded-xl bg-black/55 border border-[#C4B5FD]/15 px-4 py-3 text-center text-xs sm:text-sm text-[#F8F7FC] leading-relaxed"
              >
                {activeChapter.caption}
              </div>
            )}
          </div>

          {/* Player Controls & Scrubber */}
          <div className="px-4 sm:px-6 py-4 bg-[#141021] border-t border-[#C4B5FD]/12 space-y-3">
            {/* Timeline Scrubber */}
            <div className="space-y-1.5">
              <label htmlFor="video-scrubber" className="sr-only">
                Video explanation timeline
              </label>
              <input
                id="video-scrubber"
                type="range"
                min={0}
                max={BINARY_SEARCH_VIDEO_DURATION_SEC}
                step={0.25}
                value={currentTime}
                onChange={(e) => handleSeek(Number(e.target.value))}
                className="w-full accent-[#9B7BFF] cursor-pointer"
              />
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#B8ADD9]">
                <span>{formatTime(currentTime)}</span>
                <span>{Math.round(progressPct)}%</span>
                <span>{formatTime(BINARY_SEARCH_VIDEO_DURATION_SEC)}</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#9B7BFF] hover:bg-[#8A66FF] text-[#100D1C] font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-4 h-4" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {currentTime > 0 &&
                        currentTime < BINARY_SEARCH_VIDEO_DURATION_SEC
                          ? 'Resume'
                          : 'Play'}
                      </span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleWatchAgain}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#191427] border border-[#C4B5FD]/20 text-xs sm:text-sm font-medium text-[#C4B5FD] hover:text-white hover:border-[#9B7BFF]/60 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Watch Again</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowCaptions((prev) => !prev)}
                  aria-pressed={showCaptions}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                    showCaptions
                      ? 'bg-[#9B7BFF]/20 border-[#9B7BFF] text-[#F8F7FC]'
                      : 'bg-[#191427] border-[#C4B5FD]/20 text-[#B8ADD9]'
                  }`}
                >
                  <Subtitles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Captions {showCaptions ? 'On' : 'Off'}</span>
                </button>

                {speechSupported && (
                  <button
                    type="button"
                    onClick={() => setNarrationEnabled((prev) => !prev)}
                    aria-pressed={narrationEnabled}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                      narrationEnabled
                        ? 'bg-[#9B7BFF]/20 border-[#9B7BFF] text-[#F8F7FC]'
                        : 'bg-[#191427] border-[#C4B5FD]/20 text-[#B8ADD9]'
                    }`}
                  >
                    {narrationEnabled ? (
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>Voice {narrationEnabled ? 'On' : 'Off'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Explanation Transcript */}
      <div className="pt-2 border-t border-[#C4B5FD]/12 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h4 className="text-sm font-semibold text-[#F8F7FC]">
            Explanation Transcript
          </h4>
          <button
            type="button"
            onClick={() => setShowTranscript((prev) => !prev)}
            aria-expanded={showTranscript}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#100D1C] border border-[#C4B5FD]/20 text-xs font-medium text-[#C4B5FD] hover:text-white transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
          >
            <span>{showTranscript ? 'Hide Transcript' : 'Show Transcript'}</span>
            {showTranscript ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {showTranscript && (
          <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
            {BINARY_SEARCH_VIDEO_CHAPTERS.map((ch) => {
              const isCurrent = !usingExternal && activeChapter.id === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    if (usingExternal) {
                      setPreferAnimated(true);
                    }
                    handleSeek(ch.startSec);
                  }}
                  className={`w-full text-left rounded-xl border p-3.5 transition-colors ${
                    isCurrent
                      ? 'bg-[#9B7BFF]/14 border-[#9B7BFF]/50'
                      : 'bg-[#100D1C] border-[#C4B5FD]/12 hover:border-[#C4B5FD]/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-semibold text-[#C4B5FD]">
                      {ch.title}
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-[#B8ADD9]">
                      {formatTime(ch.startSec)}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#B8ADD9] leading-relaxed">
                    {ch.narration}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Key Learning Points Below Video */}
      <div className="pt-4 border-t border-[#C4B5FD]/12 space-y-2.5">
        <h4 className="text-sm font-semibold text-[#F8F7FC]">
          Key Learning Points
        </h4>
        <ul className="space-y-2 text-sm text-[#B8ADD9] leading-relaxed list-disc pl-5">
          {BINARY_SEARCH_KEY_POINTS.map((point, idx) => (
            <li key={idx}>{point}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
