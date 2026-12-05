import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from 'react';
import {
  ArrowUp,
  Loader2,
  Mic,
  Paperclip,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { transcribeVoiceAudio } from '../services/api';
import type { ChatAttachment } from '../shared/binarySearchData';

interface MessageComposerProps {
  onSend: (message: string, attachment?: ChatAttachment | null) => Promise<void>;
  isSending: boolean;
  disabled?: boolean;
  placeholder?: string;
  vocalizeResponse: boolean;
  onToggleVocalize: () => void;
}

type VoiceStatus = 'idle' | 'listening' | 'transcribing';

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionResultEventLike {
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

const MAX_ATTACHMENT_BYTES = 32768;

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Unable to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

function getSupportedRecorderMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return 'audio/webm';
}

export function MessageComposer({
  onSend,
  isSending,
  disabled = false,
  placeholder = 'Ask anything about Binary Search...',
  vocalizeResponse,
  onToggleVocalize,
}: MessageComposerProps) {
  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);
  const [composerError, setComposerError] = useState<string | null>(null);

  // Voice-to-Code state (inspired by duongntbk/voice-to-code)
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>('idle');
  const [micLevel, setMicLevel] = useState<number>(0);
  const [liveSpeechPreview, setLiveSpeechPreview] = useState<string>('');
  const [pauseThresholdSec, setPauseThresholdSec] = useState<number>(2.0);
  const [autoSendVoice, setAutoSendVoice] = useState<boolean>(true);
  const [showVoiceSettings, setShowVoiceSettings] = useState<boolean>(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Recording refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const meterTimerRef = useRef<number | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<BrowserSpeechRecognition | null>(null);
  const browserTranscriptRef = useRef<string>('');
  const hasDetectedSpeechRef = useRef<boolean>(false);
  const silenceStartedAtRef = useRef<number | null>(null);
  const autoSendVoiceRef = useRef<boolean>(autoSendVoice);
  const pauseThresholdRef = useRef<number>(pauseThresholdSec);

  useEffect(() => {
    autoSendVoiceRef.current = autoSendVoice;
  }, [autoSendVoice]);

  useEffect(() => {
    pauseThresholdRef.current = pauseThresholdSec;
  }, [pauseThresholdSec]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [text]);

  const cleanupAudioResources = useCallback(() => {
    if (meterTimerRef.current !== null) {
      window.clearInterval(meterTimerRef.current);
      meterTimerRef.current = null;
    }
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // Ignore already-stopped recognition
      }
      speechRecRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => undefined);
      audioContextRef.current = null;
    }
    setMicLevel(0);
  }, []);

  useEffect(() => {
    return () => {
      cleanupAudioResources();
    };
  }, [cleanupAudioResources]);

  useEffect(() => {
    if (!showVoiceSettings) return;
    const handleGlobalKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowVoiceSettings(false);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [showVoiceSettings]);

  const canSend =
    !isSending &&
    !disabled &&
    voiceStatus !== 'transcribing' &&
    (text.trim().length > 0 || attachment !== null);

  const handleSubmit = useCallback(async () => {
    if (!canSend) return;
    const messageToSend = text.trim();
    const attachmentToSend = attachment;
    setText('');
    setAttachment(null);
    setComposerError(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    await onSend(messageToSend, attachmentToSend);
  }, [attachment, canSend, onSend, text]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    setComposerError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > MAX_ATTACHMENT_BYTES) {
      setComposerError('Attached file must be 32 KB or smaller.');
      return;
    }

    try {
      const content = await file.text();
      setAttachment({
        name: file.name,
        size: file.size,
        content,
      });
    } catch {
      setComposerError('Could not read the selected file.');
    }
  };

  const stopVoiceCapture = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
      return;
    }
    cleanupAudioResources();
    setVoiceStatus('idle');
  }, [cleanupAudioResources]);

  const startVoiceCapture = async () => {
    if (voiceStatus !== 'idle' || isSending || disabled) return;
    setComposerError(null);
    setShowVoiceSettings(false);
    setLiveSpeechPreview('');
    browserTranscriptRef.current = '';
    hasDetectedSpeechRef.current = false;
    silenceStartedAtRef.current = null;
    audioChunksRef.current = [];

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setComposerError(
        'Microphone capture is not supported in this browser context.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      // Optional live SpeechRecognition overlay + backup transcript
      const SpeechCtor =
        (
          window as unknown as {
            SpeechRecognition?: new () => BrowserSpeechRecognition;
            webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
          }
        ).SpeechRecognition ||
        (
          window as unknown as {
            webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
          }
        ).webkitSpeechRecognition;

      if (SpeechCtor) {
        try {
          const rec = new SpeechCtor();
          rec.continuous = true;
          rec.interimResults = true;
          rec.lang = 'en-US';
          rec.onresult = (event) => {
            const parts: string[] = [];
            for (let i = 0; i < event.results.length; i++) {
              const phrase = event.results[i]?.[0]?.transcript ?? '';
              if (phrase) parts.push(phrase.trim());
            }
            const joined = parts.join(' ').trim();
            browserTranscriptRef.current = joined;
            setLiveSpeechPreview(joined);
          };
          rec.onerror = () => undefined;
          rec.start();
          speechRecRef.current = rec;
        } catch {
          // SpeechRecognition optional; MediaRecorder + Gemini Transcribe handles it
        }
      }

      // Web Audio RMS gain & auto-pause silence detector (inspired by voice-to-code)
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        const audioCtx = new AudioCtx();
        audioContextRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.fftSize);
        meterTimerRef.current = window.setInterval(() => {
          analyser.getByteTimeDomainData(dataArray);
          let sumSq = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const centered = (dataArray[i] - 128) / 128;
            sumSq += centered * centered;
          }
          const rms = Math.sqrt(sumSq / dataArray.length);
          const normalized = Math.min(100, Math.round(rms * 360));
          setMicLevel(normalized);

          const thresholdSec = pauseThresholdRef.current;
          if (thresholdSec > 0) {
            if (normalized >= 5) {
              hasDetectedSpeechRef.current = true;
              silenceStartedAtRef.current = null;
            } else if (hasDetectedSpeechRef.current) {
              if (silenceStartedAtRef.current === null) {
                silenceStartedAtRef.current = Date.now();
              } else if (
                Date.now() - silenceStartedAtRef.current >=
                thresholdSec * 1000
              ) {
                stopVoiceCapture();
              }
            }
          }
        }, 70);
      }

      const mimeType = getSupportedRecorderMimeType();
      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        cleanupAudioResources();
        mediaRecorderRef.current = null;

        const chunks = audioChunksRef.current;
        const backupText = browserTranscriptRef.current.trim();
        setLiveSpeechPreview('');

        if (chunks.length === 0 && !backupText) {
          setVoiceStatus('idle');
          return;
        }

        void (async () => {
          setVoiceStatus('transcribing');
          let transcript = '';

          try {
            const blob = new Blob(chunks, {
              type: mimeType.split(';')[0] || 'audio/webm',
            });
            if (blob.size > 400) {
              const base64Audio = await blobToBase64(blob);
              const res = await transcribeVoiceAudio(
                base64Audio,
                blob.type || 'audio/webm'
              );
              transcript = res.transcript.trim();
            }
          } catch (err) {
            if (!backupText) {
              setComposerError(
                err instanceof Error
                  ? err.message
                  : 'Voice transcription failed. You can try again or type your message.'
              );
            }
          }

          const finalPrompt = transcript || backupText;
          setVoiceStatus('idle');

          if (!finalPrompt) {
            if (!composerError) {
              setComposerError(
                'No speech was detected. Try speaking slightly closer to your microphone.'
              );
            }
            return;
          }

          if (autoSendVoiceRef.current) {
            await onSend(finalPrompt, attachment);
            setAttachment(null);
          } else {
            setText((prev) =>
              prev.trim() ? `${prev.trim()} ${finalPrompt}` : finalPrompt
            );
            textareaRef.current?.focus();
          }
        })();
      };

      recorder.start(250);
      setVoiceStatus('listening');
    } catch {
      cleanupAudioResources();
      setVoiceStatus('idle');
      setComposerError(
        'Microphone access was denied or unavailable. Please allow microphone permission in your browser.'
      );
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto px-3 sm:px-6 pb-3 sm:pb-5 pt-2 relative">
      {composerError && (
        <div
          role="alert"
          className="mb-2 px-3 py-1.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C] flex items-center justify-between gap-2"
        >
          <span>{composerError}</span>
          <button
            type="button"
            onClick={() => setComposerError(null)}
            aria-label="Dismiss message error"
            className="text-[#B91C1C] hover:text-[#7F1D1D]"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Voice-to-Code Settings Popover (Pause threshold, Auto-send, Vocalize Response) */}
      {showVoiceSettings && (
        <div
          role="dialog"
          aria-label="Voice-to-Code Settings"
          className="mb-2 rounded-xl bg-white border border-[#E5E7EB] shadow-lg p-3.5 space-y-3 text-xs text-[#202123]"
        >
          <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-2">
            <span className="font-semibold">Voice-to-Code Settings</span>
            <button
              type="button"
              onClick={() => setShowVoiceSettings(false)}
              aria-label="Close voice settings"
              className="p-1 text-[#6E6E80] hover:text-[#202123]"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-medium">Auto-pause silence trigger</div>
              <div className="text-[11px] text-[#6E6E80]">
                Automatically stops &amp; transcribes after silence
              </div>
            </div>
            <div className="flex items-center gap-1">
              {[
                { label: '1.5s', value: 1.5 },
                { label: '2.0s', value: 2.0 },
                { label: '3.0s', value: 3.0 },
                { label: 'Manual', value: 0 },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setPauseThresholdSec(opt.value)}
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                    pauseThresholdSec === opt.value
                      ? 'bg-[#202123] border-[#202123] text-white'
                      : 'bg-[#F7F7F8] border-[#E5E7EB] text-[#374151] hover:bg-[#ECECF1]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-medium">Auto-send voice prompt</div>
              <div className="text-[11px] text-[#6E6E80]">
                Send immediately after transcription, or edit in box first
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAutoSendVoice((prev) => !prev)}
              aria-pressed={autoSendVoice}
              className={`px-3 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                autoSendVoice
                  ? 'bg-[#10A37F] border-[#10A37F] text-white'
                  : 'bg-[#F7F7F8] border-[#E5E7EB] text-[#374151]'
              }`}
            >
              {autoSendVoice ? 'Auto-send On' : 'Review First'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-medium">Vocalize AI responses</div>
              <div className="text-[11px] text-[#6E6E80]">
                Speak tutor answers aloud automatically
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleVocalize}
              aria-pressed={vocalizeResponse}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                vocalizeResponse
                  ? 'bg-[#202123] border-[#202123] text-white'
                  : 'bg-[#F7F7F8] border-[#E5E7EB] text-[#374151]'
              }`}
            >
              {vocalizeResponse ? (
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{vocalizeResponse ? 'Voice On' : 'Voice Off'}</span>
            </button>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-[#D9D9E3] shadow-[0_2px_14px_rgba(0,0,0,0.06)] focus-within:border-[#9CA3AF] transition-colors">
        {/* Live Voice-to-Code Capture Strip */}
        {voiceStatus !== 'idle' && (
          <div className="px-3.5 pt-3 pb-2 border-b border-[#E5E7EB] space-y-2">
            <div className="flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 font-medium text-[#202123]">
                {voiceStatus === 'listening' ? (
                  <>
                    <Mic
                      className="w-3.5 h-3.5 text-[#10A37F]"
                      aria-hidden="true"
                    />
                    <span>
                      Listening
                      {pauseThresholdSec > 0
                        ? ` · Auto-pause ${pauseThresholdSec.toFixed(1)}s`
                        : ' · Manual stop'}
                    </span>
                  </>
                ) : (
                  <>
                    <Loader2
                      className="w-3.5 h-3.5 animate-spin text-[#10A37F]"
                      aria-hidden="true"
                    />
                    <span>Transcribing voice with Gemini...</span>
                  </>
                )}
              </div>

              {voiceStatus === 'listening' && (
                <button
                  type="button"
                  onClick={stopVoiceCapture}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#202123] text-white text-[11px] font-medium hover:bg-[#343541]"
                >
                  <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                  <span>Stop &amp; Transcribe</span>
                </button>
              )}
            </div>

            {voiceStatus === 'listening' && (
              <div className="space-y-1.5">
                <div className="h-1.5 w-full rounded-full bg-[#ECECF1] overflow-hidden">
                  <div
                    className="h-full bg-[#10A37F] transition-all duration-75"
                    style={{ width: `${Math.max(4, micLevel)}%` }}
                  />
                </div>
                {liveSpeechPreview && (
                  <p className="text-xs text-[#565869] italic truncate">
                    “{liveSpeechPreview}”
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {attachment && (
          <div className="px-3.5 pt-3 pb-1 flex items-center gap-2">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#F7F7F8] border border-[#E5E7EB] text-xs text-[#202123]">
              <Paperclip
                className="w-3.5 h-3.5 text-[#565869]"
                aria-hidden="true"
              />
              <span className="font-medium truncate max-w-[200px]">
                {attachment.name}
              </span>
              <span className="text-[#6E6E80] font-mono tabular-nums">
                {Math.max(1, Math.round(attachment.size / 1024))} KB
              </span>
              <button
                type="button"
                onClick={() => setAttachment(null)}
                aria-label="Remove attachment"
                className="p-0.5 text-[#6E6E80] hover:text-[#202123]"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        <div className="flex items-end gap-1.5 px-2.5 sm:px-3 py-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.py,.java,.cpp,.cc,.c,.js,.ts,.json"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isSending || disabled || voiceStatus !== 'idle'}
            aria-label="Attach code or text file"
            title="Attach code or text file"
            className="p-2 rounded-xl text-[#565869] hover:text-[#202123] hover:bg-[#F7F7F8] disabled:opacity-40 transition-colors shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202123]"
          >
            <Paperclip className="w-4 h-4" aria-hidden="true" />
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled || voiceStatus === 'transcribing'}
            placeholder={
              voiceStatus === 'listening'
                ? 'Speak your Binary Search question or code prompt...'
                : placeholder
            }
            aria-label="Message MENTORA"
            className="flex-1 resize-none bg-transparent py-2 text-[15px] text-[#202123] placeholder-[#8E8EA0] focus:outline-none max-h-[180px] leading-relaxed"
          />

          <button
            type="button"
            onClick={() => setShowVoiceSettings((prev) => !prev)}
            aria-label="Voice-to-Code settings"
            title="Voice-to-Code settings"
            aria-expanded={showVoiceSettings}
            className={`p-2 rounded-xl transition-colors shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202123] ${
              showVoiceSettings || vocalizeResponse
                ? 'text-[#10A37F] bg-[#ECFDF5]'
                : 'text-[#565869] hover:text-[#202123] hover:bg-[#F7F7F8]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              if (voiceStatus === 'listening') {
                stopVoiceCapture();
              } else {
                void startVoiceCapture();
              }
            }}
            disabled={isSending || disabled || voiceStatus === 'transcribing'}
            aria-label={
              voiceStatus === 'listening'
                ? 'Stop voice recording'
                : 'Start Voice-to-Code microphone'
            }
            title={
              voiceStatus === 'listening'
                ? 'Stop voice recording'
                : 'Speak your question (Voice-to-Code)'
            }
            className={`p-2 rounded-xl transition-colors shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202123] ${
              voiceStatus === 'listening'
                ? 'bg-[#10A37F] text-white hover:bg-[#0E8C6D]'
                : 'text-[#565869] hover:text-[#202123] hover:bg-[#F7F7F8]'
            } disabled:opacity-40`}
          >
            {voiceStatus === 'listening' ? (
              <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            ) : (
              <Mic className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={!canSend}
            aria-label="Send message"
            title="Send message"
            className="p-2 rounded-xl bg-[#202123] text-white hover:bg-[#343541] disabled:bg-[#E5E7EB] disabled:text-[#9CA3AF] disabled:cursor-not-allowed transition-colors shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202123]"
          >
            <ArrowUp className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <p className="text-center text-[11px] text-[#8E8EA0] mt-2">
        Speak via Voice-to-Code or type · Enter to send · Shift + Enter for new
        line.
      </p>
    </div>
  );
}
