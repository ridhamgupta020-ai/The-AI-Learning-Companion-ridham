import { useCallback, useEffect, useState } from 'react';
import { Eye, Menu, PanelLeftOpen, Plus } from 'lucide-react';
import type {
  ChatAttachment,
  ChatMessage,
  ChatSession,
  FeedbackRating,
} from './shared/binarySearchData';
import {
  ApiError,
  createNewChat,
  fetchChatById,
  fetchChats,
  regenerateChatPrompt,
  removeChat,
  renameOrRateChat,
  revealChatSolution,
  sendChatPrompt,
} from './services/api';
import {
  speakAssistantMessage,
  stopAllVoicePlayback,
} from './utils/voicePlayback';
import { ChatConversation } from './components/ChatConversation';
import { ChatSidebar } from './components/ChatSidebar';
import { MentoraMark } from './components/MentoraMark';
import { MessageComposer } from './components/MessageComposer';

export default function App() {
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [activeChat, setActiveChat] = useState<ChatSession | null>(null);
  const [isSidebarOpenDesktop, setIsSidebarOpenDesktop] = useState(true);
  const [isSidebarOpenMobile, setIsSidebarOpenMobile] = useState(false);

  const [isSending, setIsSending] = useState(false);
  const [typingMessageId, setTypingMessageId] = useState<string | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [vocalizeResponse, setVocalizeResponse] = useState<boolean>(false);
  const [showViewSolutionConfirm, setShowViewSolutionConfirm] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);

  const upsertChat = useCallback((updated: ChatSession) => {
    setActiveChat(updated);
    setChats((prev) => {
      const rest = prev.filter((c) => c.id !== updated.id);
      return [updated, ...rest].sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt)
      );
    });
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetchChats();
        if (active) {
          setChats(res.chats);
        }
      } catch {
        // Non-fatal on initial load; user can start a fresh chat immediately
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      stopAllVoicePlayback();
    };
  }, []);

  const handleToggleSpeakMessage = useCallback(
    async (msg: ChatMessage) => {
      if (speakingMessageId === msg.id) {
        stopAllVoicePlayback();
        setSpeakingMessageId(null);
        return;
      }
      setSpeakingMessageId(msg.id);
      await speakAssistantMessage(msg.content, () => {
        setSpeakingMessageId((curr) => (curr === msg.id ? null : curr));
      });
    },
    [speakingMessageId]
  );

  const handleNewOpenChat = () => {
    stopAllVoicePlayback();
    setSpeakingMessageId(null);
    setErrorMessage(null);
    setSessionExpired(false);
    setShowViewSolutionConfirm(false);
    setTypingMessageId(null);
    setActiveChat(null);
  };

  const handleStartSocraticChallenge = async () => {
    setErrorMessage(null);
    setSessionExpired(false);
    setShowViewSolutionConfirm(false);
    setIsSending(true);
    try {
      const res = await createNewChat('socratic_challenge');
      upsertChat(res.chat);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to start a new Socratic challenge.'
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleSelectChat = async (chatId: string) => {
    setErrorMessage(null);
    setSessionExpired(false);
    setShowViewSolutionConfirm(false);
    setTypingMessageId(null);
    const cached = chats.find((c) => c.id === chatId);
    if (cached) {
      setActiveChat(cached);
    }
    try {
      const res = await fetchChatById(chatId);
      upsertChat(res.chat);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to load conversation.'
      );
    }
  };

  const handleRenameChat = async (chatId: string, nextTitle: string) => {
    try {
      const res = await renameOrRateChat(chatId, { title: nextTitle });
      setChats((prev) =>
        prev.map((c) => (c.id === chatId ? res.chat : c))
      );
      if (activeChat?.id === chatId) {
        setActiveChat(res.chat);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to rename conversation.'
      );
    }
  };

  const handleDeleteChat = async (chatId: string) => {
    try {
      await removeChat(chatId);
      setChats((prev) => prev.filter((c) => c.id !== chatId));
      if (activeChat?.id === chatId) {
        setActiveChat(null);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to delete conversation.'
      );
    }
  };

  const handleSendMessage = async (
    message: string,
    attachment?: ChatAttachment | null
  ) => {
    setErrorMessage(null);
    setSessionExpired(false);
    setShowViewSolutionConfirm(false);
    setIsSending(true);

    try {
      let targetChat = activeChat;
      if (!targetChat) {
        const created = await createNewChat('open_tutor');
        targetChat = created.chat;
      }

      const res = await sendChatPrompt(targetChat.id, message, attachment);
      const updated = res.chat;
      const latestMsg = updated.messages[updated.messages.length - 1];
      if (latestMsg && latestMsg.role === 'assistant') {
        setTypingMessageId(latestMsg.id);
        if (vocalizeResponse) {
          setSpeakingMessageId(latestMsg.id);
          void speakAssistantMessage(latestMsg.content, () => {
            setSpeakingMessageId((curr) =>
              curr === latestMsg.id ? null : curr
            );
          });
        }
      }
      upsertChat(updated);
    } catch (err) {
      if (err instanceof ApiError && err.isSessionExpired) {
        setSessionExpired(true);
      }
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to send message. Please try again.'
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleRegenerate = async () => {
    if (!activeChat) return;
    setErrorMessage(null);
    setSessionExpired(false);
    setIsSending(true);
    try {
      const res = await regenerateChatPrompt(activeChat.id);
      const latestMsg = res.chat.messages[res.chat.messages.length - 1];
      if (latestMsg && latestMsg.role === 'assistant') {
        setTypingMessageId(latestMsg.id);
      }
      upsertChat(res.chat);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to regenerate response.'
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleFeedback = async (
    messageId: string,
    rating: FeedbackRating
  ) => {
    if (!activeChat) return;
    try {
      const res = await renameOrRateChat(activeChat.id, {
        messageId,
        feedback: rating,
      });
      upsertChat(res.chat);
    } catch {
      // Ignore silent feedback failure
    }
  };

  const handleRevealSolution = async () => {
    if (!activeChat) return;
    setErrorMessage(null);
    setSessionExpired(false);
    setShowViewSolutionConfirm(false);
    setIsSending(true);
    try {
      const res = await revealChatSolution(activeChat.id);
      const latestMsg = res.chat.messages[res.chat.messages.length - 1];
      if (latestMsg && latestMsg.role === 'assistant') {
        setTypingMessageId(latestMsg.id);
      }
      upsertChat(res.chat);

      const reduceMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          document.getElementById('written-solution')?.scrollIntoView({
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
      setIsSending(false);
    }
  };

  const handleTypingComplete = useCallback(() => {
    setTypingMessageId(null);
  }, []);

  const isSocraticActive =
    activeChat?.mode === 'socratic_challenge' &&
    activeChat?.runState?.runStatus === 'active';

  return (
    <div className="h-screen w-full flex bg-white text-[#202123] overflow-hidden">
      <a
        href="#main-chat"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:rounded-lg focus:bg-[#202123] focus:text-white focus:text-xs focus:font-medium"
      >
        Skip to conversation
      </a>

      {/* Left Collapsible Sidebar */}
      <ChatSidebar
        chats={chats}
        activeChatId={activeChat?.id ?? null}
        isOpenDesktop={isSidebarOpenDesktop}
        isOpenMobile={isSidebarOpenMobile}
        onCloseMobile={() => setIsSidebarOpenMobile(false)}
        onToggleDesktop={() => setIsSidebarOpenDesktop((prev) => !prev)}
        onSelectChat={(id) => void handleSelectChat(id)}
        onNewChat={handleNewOpenChat}
        onNewChallenge={() => void handleStartSocraticChallenge()}
        onRenameChat={handleRenameChat}
        onDeleteChat={handleDeleteChat}
      />

      {/* Main Conversation Column */}
      <main
        id="main-chat"
        aria-label="Binary Search AI Tutor workspace"
        className="flex-1 flex flex-col min-w-0 h-full bg-white"
      >
        <div className="sr-only" aria-live="polite">
          {isSending ? 'Generating Binary Search tutor response.' : ''}
        </div>

        {/* Minimal Top Header */}
        <header className="h-14 px-3 sm:px-4 border-b border-[#E5E7EB]/80 flex items-center justify-between gap-3 shrink-0 bg-white">
          <div className="flex items-center gap-2 min-w-0">
            {/* Mobile drawer toggle */}
            <button
              type="button"
              onClick={() => setIsSidebarOpenMobile(true)}
              aria-label="Open navigation sidebar"
              className="md:hidden p-2 rounded-lg text-[#565869] hover:text-[#202123] hover:bg-[#F7F7F8]"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>

            {/* Desktop re-open toggle when collapsed */}
            {!isSidebarOpenDesktop && (
              <button
                type="button"
                onClick={() => setIsSidebarOpenDesktop(true)}
                aria-label="Expand sidebar"
                title="Expand sidebar"
                className="hidden md:inline-flex p-2 rounded-lg text-[#565869] hover:text-[#202123] hover:bg-[#F7F7F8]"
              >
                <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
              </button>
            )}

            <div className="flex items-center gap-2 min-w-0">
              {!isSidebarOpenDesktop && <MentoraMark size={22} />}
              <span className="text-sm font-semibold text-[#202123] truncate">
                {activeChat ? activeChat.title : 'MENTORA · Binary Search Tutor'}
              </span>
            </div>
          </div>

          {/* Right Header Controls: Active 3-Turn Counters + View Solution or New Chat */}
          <div className="flex items-center gap-2 shrink-0">
            {activeChat?.mode === 'socratic_challenge' && activeChat.runState && (
              <div className="hidden sm:flex items-center gap-2 text-xs font-mono tabular-nums text-[#565869] bg-[#F7F7F8] border border-[#E5E7EB] rounded-lg px-2.5 py-1.5">
                <span>
                  Turns {activeChat.runState.turnCount}/
                  {activeChat.runState.maxTurns}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Hints {activeChat.runState.hintCount}/
                  {activeChat.runState.maxHints}
                </span>
              </div>
            )}

            {isSocraticActive && (
              <button
                type="button"
                onClick={() => setShowViewSolutionConfirm(true)}
                disabled={isSending}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#202123] hover:bg-[#343541] text-white text-xs font-medium transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 min-h-[36px]"
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>View Solution</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleNewOpenChat}
              aria-label="Start new chat"
              title="New chat"
              className="md:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] text-xs font-medium text-[#202123] hover:bg-[#F7F7F8] whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>New</span>
            </button>
          </div>
        </header>

        {/* Scrollable Conversation Area */}
        <ChatConversation
          chat={activeChat}
          isSending={isSending}
          typingMessageId={typingMessageId}
          speakingMessageId={speakingMessageId}
          onTypingComplete={handleTypingComplete}
          onSelectSuggestion={(promptText) => handleSendMessage(promptText)}
          onStartChallenge={handleStartSocraticChallenge}
          onRegenerate={handleRegenerate}
          onFeedback={handleFeedback}
          onToggleSpeakMessage={handleToggleSpeakMessage}
          onRevealSolution={handleRevealSolution}
          showViewSolutionConfirm={showViewSolutionConfirm}
          onCancelViewSolutionConfirm={() => setShowViewSolutionConfirm(false)}
          errorMessage={errorMessage}
          sessionExpired={sessionExpired}
        />

        {/* Floating Bottom-Center Message Composer */}
        <MessageComposer
          onSend={handleSendMessage}
          isSending={isSending}
          vocalizeResponse={vocalizeResponse}
          onToggleVocalize={() => {
            setVocalizeResponse((prev) => {
              if (prev) {
                stopAllVoicePlayback();
                setSpeakingMessageId(null);
              }
              return !prev;
            });
          }}
          placeholder={
            isSocraticActive
              ? 'Explain your Binary Search step by step (or click View Solution)...'
              : 'Ask anything about Binary Search...'
          }
        />
      </main>
    </div>
  );
}
