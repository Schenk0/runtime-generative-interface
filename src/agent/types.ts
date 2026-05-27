export type ChatRole = 'user' | 'assistant' | 'system';

export type ChatPart =
  | { kind: 'text'; text: string }
  | {
      kind: 'tool';
      id: string;
      name: string;
      args: Record<string, unknown>;
      status: 'pending' | 'ok' | 'error';
      result?: string;
      error?: string;
    };

export interface ChatMessage {
  role: ChatRole;
  parts: ChatPart[];
}

// Provider-neutral event stream from the agent loop. The Gemini provider
// translates Gemini's stream events into these.
export type AgentEvent =
  | { type: 'text_delta'; text: string }
  | { type: 'tool_call_started'; id: string; name: string; args: Record<string, unknown> }
  | { type: 'tool_call_completed'; id: string; result: string }
  | { type: 'tool_call_failed'; id: string; error: string }
  | { type: 'done' }
  | { type: 'error'; message: string };
