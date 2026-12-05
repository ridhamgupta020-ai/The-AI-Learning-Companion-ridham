import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BinarySearchVisualizer } from '../../src/components/BinarySearchVisualizer';
import { ChatSidebar } from '../../src/components/ChatSidebar';
import { MarkdownMessage } from '../../src/components/MarkdownMessage';
import { MessageComposer } from '../../src/components/MessageComposer';
import { VideoExplanationSection } from '../../src/components/VideoExplanationSection';
import {
  OFFICIAL_PRACTICE_PROBLEM,
  OFFICIAL_REFERENCE_SOLUTION,
  type ChatSession,
} from '../../src/shared/binarySearchData';

describe('Frontend components tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders Markdown headings, lists, code blocks, and copies code to clipboard', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    const sampleMarkdown = `### Binary Search Complexity
- Time: \`O(log n)\`

\`\`\`python
def binary_search(arr, target):
    return 5
\`\`\``;

    render(<MarkdownMessage content={sampleMarkdown} />);

    expect(screen.getByText('Binary Search Complexity')).toBeInTheDocument();
    expect(screen.getByText('python')).toBeInTheDocument();
    expect(screen.getByText(/binary_search/)).toBeInTheDocument();

    const copyBtn = screen.getByRole('button', { name: /copy code/i });
    await user.click(copyBtn);

    expect(writeText).toHaveBeenCalledWith(
      'def binary_search(arr, target):\n    return 5'
    );
    expect(screen.getByText('Copied')).toBeInTheDocument();
  });

  it('renders VideoExplanationSection with Play/Pause, Watch Again, Captions toggle, Transcript chapters, and Key Learning Points', async () => {
    const user = userEvent.setup();
    render(<VideoExplanationSection />);

    expect(
      screen.getByRole('heading', { name: 'Watch the Video Explanation' })
    ).toBeInTheDocument();
    expect(screen.getByText('Key Learning Points')).toBeInTheDocument();
    expect(
      screen.getByText(/Input must be sorted ascending/i)
    ).toBeInTheDocument();

    const playBtn = screen.getByRole('button', { name: /play/i });
    await user.click(playBtn);
    expect(screen.getByRole('button', { name: /pause/i })).toBeInTheDocument();

    const captionsBtn = screen.getByRole('button', { name: /captions on/i });
    await user.click(captionsBtn);
    expect(
      screen.getByRole('button', { name: /captions off/i })
    ).toBeInTheDocument();

    const toggleTranscript = screen.getByRole('button', {
      name: /hide transcript/i,
    });
    await user.click(toggleTranscript);
    expect(
      screen.getByRole('button', { name: /show transcript/i })
    ).toBeInTheDocument();
  });

  it('supports searching, renaming, and deleting chats in ChatSidebar', async () => {
    const user = userEvent.setup();
    const now = new Date().toISOString();
    const chats: ChatSession[] = [
      {
        id: '11111111-1111-4111-8111-111111111111',
        title: 'Binary Search Trace',
        mode: 'open_tutor',
        createdAt: now,
        updatedAt: now,
        messages: [],
        linkedRunId: null,
        runState: null,
      },
      {
        id: '22222222-2222-4222-8222-222222222222',
        title: 'Python Implementation',
        mode: 'open_tutor',
        createdAt: now,
        updatedAt: now,
        messages: [],
        linkedRunId: null,
        runState: null,
      },
    ];

    const onRenameChat = vi.fn().mockResolvedValue(undefined);
    const onDeleteChat = vi.fn().mockResolvedValue(undefined);

    render(
      <ChatSidebar
        chats={chats}
        activeChatId={chats[0].id}
        isOpenDesktop={true}
        isOpenMobile={false}
        onCloseMobile={vi.fn()}
        onToggleDesktop={vi.fn()}
        onSelectChat={vi.fn()}
        onNewChat={vi.fn()}
        onNewChallenge={vi.fn()}
        onRenameChat={onRenameChat}
        onDeleteChat={onDeleteChat}
      />
    );

    const searchInput = screen.getByRole('searchbox', {
      name: /search chats/i,
    });
    await user.type(searchInput, 'Python');
    expect(screen.queryByText('Binary Search Trace')).not.toBeInTheDocument();
    expect(screen.getByText('Python Implementation')).toBeInTheDocument();

    await user.clear(searchInput);
    const renameBtn = screen.getByRole('button', {
      name: 'Rename Binary Search Trace',
    });
    await user.click(renameBtn);
    const titleInput = screen.getByRole('textbox', {
      name: /rename conversation/i,
    });
    await user.clear(titleInput);
    await user.type(titleInput, 'Renamed Session{Enter}');
    expect(onRenameChat).toHaveBeenCalledWith(
      chats[0].id,
      'Renamed Session'
    );

    const deleteBtn = screen.getByRole('button', {
      name: 'Delete Python Implementation',
    });
    await user.click(deleteBtn);
    await user.click(screen.getByRole('button', { name: /^Delete$/i }));
    expect(onDeleteChat).toHaveBeenCalledWith(chats[1].id);
  });

  it('submits messages via Enter and closes Voice-to-Code settings with Escape in MessageComposer', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn().mockResolvedValue(undefined);

    render(
      <MessageComposer
        onSend={onSend}
        isSending={false}
        vocalizeResponse={false}
        onToggleVocalize={vi.fn()}
      />
    );

    const settingsBtn = screen.getByRole('button', {
      name: /voice-to-code settings/i,
    });
    await user.click(settingsBtn);
    expect(
      screen.getByRole('dialog', { name: /voice-to-code settings/i })
    ).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('dialog', { name: /voice-to-code settings/i })
    ).not.toBeInTheDocument();

    const textarea = screen.getByRole('textbox', { name: 'Message MENTORA' });
    await user.type(textarea, 'Explain mid calculation{Enter}');
    expect(onSend).toHaveBeenCalledWith('Explain mid calculation', null);
  });

  it('steps through reference trace iterations in BinarySearchVisualizer', async () => {
    const user = userEvent.setup();
    render(
      <BinarySearchVisualizer
        array={OFFICIAL_PRACTICE_PROBLEM.array}
        target={OFFICIAL_PRACTICE_PROBLEM.target}
        runStatus="completed"
        solution={OFFICIAL_REFERENCE_SOLUTION}
      />
    );

    expect(
      screen.getByText(/Iteration 1: mid = floor\(\(0 \+ 8\) \/ 2\) = 4/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Iteration 3' }));
    expect(
      screen.getByText(/Iteration 3: mid = floor\(\(5 \+ 5\) \/ 2\) = 5/i)
    ).toBeInTheDocument();
  });
});
