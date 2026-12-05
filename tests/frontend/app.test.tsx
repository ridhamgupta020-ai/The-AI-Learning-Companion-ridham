import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App';
import {
  OFFICIAL_REFERENCE_SOLUTION,
  type ChatSession,
} from '../../src/shared/binarySearchData';

describe('App frontend integration tests', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('renders the ChatGPT-inspired welcome screen with 4 clickable suggestion prompts and submits a prompt', async () => {
    const user = userEvent.setup();
    const createdChat: ChatSession = {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      title: 'New Binary Search Chat',
      mode: 'open_tutor',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [],
      linkedRunId: null,
      runState: null,
    };

    const updatedChat: ChatSession = {
      ...createdChat,
      title: 'Binary Search Complete Solution',
      messages: [
        {
          id: 'm1',
          role: 'user',
          content: 'Show me a complete solution.',
          createdAt: new Date().toISOString(),
        },
        {
          id: 'm2',
          role: 'assistant',
          content: 'Here is the **Binary Search** solution with `O(log n)` time.',
          createdAt: new Date().toISOString(),
          showVisualizer: true,
          showWrittenSolution: true,
          showVideo: true,
          solution: OFFICIAL_REFERENCE_SOLUTION,
        },
      ],
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === '/api/chats' && (!init?.method || init.method === 'GET')) {
        return new Response(JSON.stringify({ chats: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/chats' && init?.method === 'POST') {
        return new Response(JSON.stringify({ chat: createdChat }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (
        url === `/api/chats/${createdChat.id}/message` &&
        init?.method === 'POST'
      ) {
        return new Response(JSON.stringify({ chat: updatedChat }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ error: 'Not found' }), {
        status: 404,
      });
    });

    global.fetch = fetchMock as typeof fetch;

    render(<App />);

    expect(
      screen.getByRole('heading', {
        name: 'What would you like to learn today?',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText('Your personal Binary Search AI Tutor.')
    ).toBeInTheDocument();
    expect(screen.getByText('Explain Binary Search.')).toBeInTheDocument();
    expect(screen.getByText('Show me a complete solution.')).toBeInTheDocument();
    expect(screen.getByText('Explain with an example.')).toBeInTheDocument();
    expect(screen.getByText('Give me a video explanation.')).toBeInTheDocument();

    await user.click(screen.getByText('Show me a complete solution.'));

    expect(
      await screen.findByText('Interactive Search Boundary Visualisation')
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Watch the Video Explanation' })
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/Complete Written Solution/i)
    ).toBeInTheDocument();
  });

  it('displays accessible error state when submitting a message fails', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === '/api/chats' && (!init?.method || init.method === 'GET')) {
        return new Response(JSON.stringify({ chats: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/chats' && init?.method === 'POST') {
        return new Response(
          JSON.stringify({ error: 'Server temporarily unavailable.' }),
          {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }
      return new Response(JSON.stringify({ error: 'Unexpected call' }), {
        status: 500,
      });
    });

    global.fetch = fetchMock as typeof fetch;

    render(<App />);

    const input = screen.getByRole('textbox', { name: 'Message MENTORA' });
    await user.type(input, 'Explain Binary Search{Enter}');

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Server temporarily unavailable.'
      );
    });
  });
});
