import { synthesizeVoiceSpeech } from '../services/api';

let activeAudio: HTMLAudioElement | null = null;

export function stopAllVoicePlayback(): void {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function stripMarkdownForSpeech(markdownText: string): string {
  return markdownText
    .replace(/```[\s\S]*?```/g, ' Code snippet included in chat. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^#{1,4}\s+/gm, '')
    .replace(/^\s*[-*]\s+/gm, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 750);
}

export async function speakAssistantMessage(
  markdownText: string,
  onEnded: () => void
): Promise<void> {
  stopAllVoicePlayback();

  try {
    const res = await synthesizeVoiceSpeech(markdownText);
    const audio = new Audio(`data:${res.mimeType};base64,${res.audioBase64}`);
    activeAudio = audio;
    audio.onended = () => {
      if (activeAudio === audio) {
        activeAudio = null;
      }
      onEnded();
    };
    audio.onerror = () => {
      if (activeAudio === audio) {
        activeAudio = null;
      }
      onEnded();
    };
    await audio.play();
    return;
  } catch {
    // Graceful fallback to browser speechSynthesis when server TTS is unavailable
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    const spoken = stripMarkdownForSpeech(markdownText);
    if (!spoken) {
      onEnded();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(spoken);
    utterance.rate = 1.0;
    utterance.onend = onEnded;
    utterance.onerror = onEnded;
    window.speechSynthesis.speak(utterance);
    return;
  }

  onEnded();
}
