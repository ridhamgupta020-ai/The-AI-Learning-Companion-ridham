import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import { ArrowUp, Paperclip, X } from 'lucide-react';
import type { ChatAttachment } from '../shared/binarySearchData';

interface MessageComposerProps {
  onSend: (message: string, attachment?: ChatAttachment | null) => Promise<void>;
  isSending: boolean;
  disabled?: boolean;
  placeholder?: string;
}

const MAX_ATTACHMENT_BYTES = 32768;

export function MessageComposer({
  onSend,
  isSending,
  disabled = false,
  placeholder = 'Ask anything about Binary Search...',
}: MessageComposerProps) {
  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [text]);

  const canSend =
    !isSending && !disabled && (text.trim().length > 0 || attachment !== null);

  const handleSubmit = async () => {
    if (!canSend) return;
    const messageToSend = text.trim();
    const attachmentToSend = attachment;
    setText('');
    setAttachment(null);
    setAttachmentError(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    await onSend(messageToSend, attachmentToSend);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    setAttachmentError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > MAX_ATTACHMENT_BYTES) {
      setAttachmentError('Attached file must be 32 KB or smaller.');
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
      setAttachmentError('Could not read the selected file.');
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto px-3 sm:px-6 pb-3 sm:pb-5 pt-2">
      {attachmentError && (
        <div
          role="alert"
          className="mb-2 px-3 py-1.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]"
        >
          {attachmentError}
        </div>
      )}

      <div className="rounded-2xl bg-white border border-[#D9D9E3] shadow-[0_2px_14px_rgba(0,0,0,0.06)] focus-within:border-[#9CA3AF] transition-colors">
        {attachment && (
          <div className="px-3.5 pt-3 pb-1 flex items-center gap-2">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#F7F7F8] border border-[#E5E7EB] text-xs text-[#202123]">
              <Paperclip className="w-3.5 h-3.5 text-[#565869]" aria-hidden="true" />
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

        <div className="flex items-end gap-2 px-3 py-2.5">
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
            disabled={isSending || disabled}
            aria-label="Attach code or text file"
            title="Attach code or text file"
            className="p-2 rounded-xl text-[#565869] hover:text-[#202123] hover:bg-[#F7F7F8] disabled:opacity-40 transition-colors shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <Paperclip className="w-4 h-4" aria-hidden="true" />
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder={placeholder}
            aria-label="Message MENTORA"
            className="flex-1 resize-none bg-transparent py-2 text-[15px] text-[#202123] placeholder-[#8E8EA0] focus:outline-none max-h-[180px] leading-relaxed"
          />

          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={!canSend}
            aria-label="Send message"
            title="Send message"
            className="p-2 rounded-xl bg-[#202123] text-white hover:bg-[#343541] disabled:bg-[#E5E7EB] disabled:text-[#9CA3AF] disabled:cursor-not-allowed transition-colors shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <ArrowUp className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <p className="text-center text-[11px] text-[#8E8EA0] mt-2">
        MENTORA helps you reason through Binary Search step by step. Enter to send · Shift + Enter for new line.
      </p>
    </div>
  );
}
