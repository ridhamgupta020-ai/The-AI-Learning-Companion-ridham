import { useMemo, useState } from 'react';
import {
  Check,
  MessageSquare,
  PanelLeftClose,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type { ChatSession } from '../shared/binarySearchData';
import { MentoraMark } from './MentoraMark';

interface ChatSidebarProps {
  chats: ChatSession[];
  activeChatId: string | null;
  isOpenDesktop: boolean;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onToggleDesktop: () => void;
  onSelectChat: (chatId: string) => void;
  onNewChat: () => void;
  onNewChallenge: () => void;
  onRenameChat: (chatId: string, nextTitle: string) => Promise<void>;
  onDeleteChat: (chatId: string) => Promise<void>;
}

type DateBucket = 'Today' | 'Yesterday' | 'Previous 7 Days' | 'Older';

function getDateBucket(isoString: string): DateBucket {
  const target = new Date(isoString);
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const startOfTarget = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate()
  ).getTime();
  const diffDays = Math.round((startOfToday - startOfTarget) / 86_400_000);

  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays <= 7) return 'Previous 7 Days';
  return 'Older';
}

export function ChatSidebar({
  chats,
  activeChatId,
  isOpenDesktop,
  isOpenMobile,
  onCloseMobile,
  onToggleDesktop,
  onSelectChat,
  onNewChat,
  onNewChallenge,
  onRenameChat,
  onDeleteChat,
}: ChatSidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter(
      (chat) =>
        chat.title.toLowerCase().includes(q) ||
        chat.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [chats, searchQuery]);

  const groupedChats = useMemo(() => {
    const groups: Record<DateBucket, ChatSession[]> = {
      Today: [],
      Yesterday: [],
      'Previous 7 Days': [],
      Older: [],
    };
    for (const chat of filteredChats) {
      groups[getDateBucket(chat.updatedAt)].push(chat);
    }
    return groups;
  }, [filteredChats]);

  const bucketOrder: DateBucket[] = [
    'Today',
    'Yesterday',
    'Previous 7 Days',
    'Older',
  ];

  const startRename = (chat: ChatSession) => {
    setConfirmDeleteId(null);
    setEditingChatId(chat.id);
    setDraftTitle(chat.title);
  };

  const commitRename = async (chatId: string) => {
    const trimmed = draftTitle.trim();
    setEditingChatId(null);
    if (trimmed) {
      await onRenameChat(chatId, trimmed);
    }
  };

  const sidebarBody = (
    <div className="flex flex-col h-full w-[260px] bg-[#F7F7F8] border-r border-[#E5E7EB] text-[#202123] select-none">
      {/* Top Brand & Collapse Row */}
      <div className="px-3 pt-3 pb-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 px-1.5 py-1 rounded-lg hover:bg-[#ECECF1] transition-colors text-left"
        >
          <MentoraMark size={24} />
          <span className="font-semibold text-sm tracking-tight text-[#202123] whitespace-nowrap">
            MENTORA
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onToggleDesktop();
            onCloseMobile();
          }}
          aria-label="Collapse sidebar"
          title="Collapse sidebar"
          className="p-2 rounded-lg text-[#565869] hover:text-[#202123] hover:bg-[#ECECF1] transition-colors"
        >
          <PanelLeftClose className="w-4 h-4 hidden md:block" aria-hidden="true" />
          <X className="w-4 h-4 md:hidden" aria-hidden="true" />
        </button>
      </div>

      {/* Primary Sidebar Actions */}
      <div className="px-3 space-y-1.5 pb-3">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-white border border-[#E5E7EB] hover:bg-[#ECECF1]/60 text-sm font-medium text-[#202123] transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4 text-[#202123]" aria-hidden="true" />
          <span>New chat</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onNewChallenge();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-[#ECECF1] text-xs font-medium text-[#374151] transition-colors whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#10A37F]" aria-hidden="true" />
          <span>3-Turn Socratic Challenge</span>
        </button>

        {/* Search Chats */}
        <div className="relative pt-1">
          <Search
            className="w-3.5 h-3.5 text-[#6E6E80] absolute left-3 top-1/2 -translate-y-1/2 mt-0.5 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search chats..."
            aria-label="Search chats"
            className="w-full pl-8 pr-3 py-2 rounded-lg bg-white border border-[#E5E7EB] text-xs text-[#202123] placeholder-[#6E6E80] focus:outline-none focus:border-[#202123]"
          />
        </div>
      </div>

      {/* Date-grouped Conversation History */}
      <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-4">
        {filteredChats.length === 0 ? (
          <div className="px-3 py-6 text-xs text-[#6E6E80] text-center">
            {searchQuery.trim()
              ? 'No matching conversations.'
              : 'Your Binary Search conversations will appear here.'}
          </div>
        ) : (
          bucketOrder.map((bucket) => {
            const list = groupedChats[bucket];
            if (list.length === 0) return null;

            return (
              <div key={bucket} className="space-y-0.5">
                <div className="px-2.5 py-1 text-[11px] font-medium text-[#6E6E80]">
                  {bucket}
                </div>
                {list.map((chat) => {
                  const isActive = chat.id === activeChatId;
                  const isEditing = editingChatId === chat.id;
                  const isConfirmingDelete = confirmDeleteId === chat.id;

                  return (
                    <div
                      key={chat.id}
                      className={`group relative rounded-lg transition-colors ${
                        isActive ? 'bg-[#ECECF1]' : 'hover:bg-[#ECECF1]/70'
                      }`}
                    >
                      {isEditing ? (
                        <div className="flex items-center gap-1 px-2 py-1.5">
                          <input
                            type="text"
                            value={draftTitle}
                            onChange={(e) => setDraftTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                void commitRename(chat.id);
                              } else if (e.key === 'Escape') {
                                setEditingChatId(null);
                              }
                            }}
                            autoFocus
                            aria-label="Rename conversation"
                            className="flex-1 min-w-0 px-2 py-1 rounded bg-white border border-[#202123] text-xs text-[#202123] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => void commitRename(chat.id)}
                            aria-label="Save title"
                            className="p-1 text-[#10A37F] hover:text-[#0E8C6D]"
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingChatId(null)}
                            aria-label="Cancel rename"
                            className="p-1 text-[#6E6E80] hover:text-[#202123]"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ) : isConfirmingDelete ? (
                        <div className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs">
                          <span className="text-[#202123] font-medium truncate">
                            Delete chat?
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(null);
                                void onDeleteChat(chat.id);
                              }}
                              className="px-2 py-1 rounded bg-[#DC2626] text-white text-[11px] font-medium hover:bg-[#B91C1C]"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded bg-white border border-[#E5E7EB] text-[#374151] text-[11px]"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectChat(chat.id);
                              onCloseMobile();
                            }}
                            className="flex-1 min-w-0 flex items-center gap-2 px-2.5 py-2 text-left text-[13px] text-[#202123]"
                          >
                            <MessageSquare
                              className="w-3.5 h-3.5 text-[#6E6E80] shrink-0"
                              aria-hidden="true"
                            />
                            <span className="truncate">{chat.title}</span>
                          </button>

                          <div
                            className={`flex items-center pr-1.5 gap-0.5 shrink-0 ${
                              isActive
                                ? 'opacity-100'
                                : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                            } transition-opacity`}
                          >
                            <button
                              type="button"
                              onClick={() => startRename(chat)}
                              aria-label={`Rename ${chat.title}`}
                              title="Rename chat"
                              className="p-1.5 rounded text-[#6E6E80] hover:text-[#202123] hover:bg-white/70"
                            >
                              <Pencil className="w-3 h-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(chat.id)}
                              aria-label={`Delete ${chat.title}`}
                              title="Delete chat"
                              className="p-1.5 rounded text-[#6E6E80] hover:text-[#DC2626] hover:bg-white/70"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Learner Profile */}
      <div className="p-3 border-t border-[#E5E7EB]">
        <div className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg">
          <div className="w-8 h-8 rounded-full bg-[#202123] text-white flex items-center justify-center shrink-0">
            <User className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#202123] truncate">
              Guest Learner
            </div>
            <div className="text-[11px] text-[#6E6E80] truncate">
              Binary Search AI Tutor
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop / Tablet Collapsible Sidebar */}
      <aside
        aria-label="Conversation history sidebar"
        className={`hidden md:block shrink-0 transition-all duration-200 overflow-hidden ${
          isOpenDesktop ? 'w-[260px]' : 'w-0'
        }`}
      >
        {isOpenDesktop && sidebarBody}
      </aside>

      {/* Mobile Slide-Out Sidebar */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            onClick={onCloseMobile}
            aria-hidden="true"
            className="fixed inset-0 bg-black/30 backdrop-blur-[1px]"
          />
          <aside
            aria-label="Mobile conversation history sidebar"
            className="relative z-10 h-full shadow-xl"
          >
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
}
