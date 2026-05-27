import { useEffect, useRef, useState } from 'react';
import type { WebContainer } from '@webcontainer/api';
import type { ApiKeyState } from '../hooks/useApiKey';
import type { ChatMessage, ChatPart } from '../agent/types';
import { runAgentTurn } from '../agent/client';

interface Props {
  open: boolean;
  webcontainer: WebContainer | null;
  apiKey: ApiKeyState;
  onOpenSettings: () => void;
  onClose: () => void;
}

const ROLE_LABEL_TONE: Record<ChatMessage['role'], string> = {
  user: 'text-[#1a1917]',
  assistant: 'text-[#3f3c3a]',
  system: 'text-[#8a8580]',
};

const MODEL_LABELS: Record<string, string> = {
  'gemini-3-flash-preview': 'Gemini 3 Flash Preview',
  'gemini-3.1-pro-preview': 'Gemini 3.1 Pro Preview',
};

export function ChatPanel({ open, webcontainer, apiKey, onOpenSettings, onClose }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [running, setRunning] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const isIdle = messages.length === 0;

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => textareaRef.current?.focus(), 140);
      return () => clearTimeout(t);
    }
  }, [open]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 220) + 'px';
  }, [input]);

  // Stick to the bottom while a turn is streaming, and after each new message.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages]);

  async function send() {
    if (!input.trim() || running) return;
    if (!webcontainer) {
      setMessages((m) => [
        ...m,
        { role: 'system', parts: [{ kind: 'text', text: 'WebContainer not ready yet — give it a moment.' }] },
      ]);
      return;
    }
    if (!apiKey.apiKey) {
      onOpenSettings();
      return;
    }

    const userText = input;
    const userMsg: ChatMessage = { role: 'user', parts: [{ kind: 'text', text: userText }] };
    const assistantMsg: ChatMessage = { role: 'assistant', parts: [] };

    // Snapshot history (without the empty assistant placeholder) for the agent.
    const historyForAgent: ChatMessage[] = [...messages, userMsg];

    setMessages((m) => [...m, userMsg, assistantMsg]);
    setInput('');
    setRunning(true);

    const abort = new AbortController();
    abortRef.current = abort;

    // Mutate the trailing assistant message in place via setMessages with a new
    // array reference so React picks up the change without us reconstructing
    // every part on every event.
    const apply = (mutate: (parts: ChatPart[]) => void) => {
      setMessages((prev) => {
        const next = prev.slice();
        const last = next[next.length - 1];
        if (!last || last.role !== 'assistant') return prev;
        const parts = last.parts.slice();
        mutate(parts);
        next[next.length - 1] = { ...last, parts };
        return next;
      });
    };

    try {
      for await (const ev of runAgentTurn({
        webcontainer,
        apiKey: apiKey.apiKey,
        model: apiKey.model,
        history: historyForAgent,
        signal: abort.signal,
      })) {
        if (ev.type === 'text_delta') {
          apply((parts) => {
            const last = parts[parts.length - 1];
            if (last && last.kind === 'text') {
              parts[parts.length - 1] = { kind: 'text', text: last.text + ev.text };
            } else {
              parts.push({ kind: 'text', text: ev.text });
            }
          });
        } else if (ev.type === 'tool_call_started') {
          apply((parts) => {
            parts.push({
              kind: 'tool',
              id: ev.id,
              name: ev.name,
              args: ev.args,
              status: 'pending',
            });
          });
        } else if (ev.type === 'tool_call_completed') {
          apply((parts) => {
            const idx = parts.findIndex((p) => p.kind === 'tool' && p.id === ev.id);
            if (idx >= 0) {
              const t = parts[idx];
              if (t.kind === 'tool') {
                parts[idx] = { ...t, status: 'ok', result: ev.result };
              }
            }
          });
        } else if (ev.type === 'tool_call_failed') {
          apply((parts) => {
            const idx = parts.findIndex((p) => p.kind === 'tool' && p.id === ev.id);
            if (idx >= 0) {
              const t = parts[idx];
              if (t.kind === 'tool') {
                parts[idx] = { ...t, status: 'error', error: ev.error };
              }
            }
          });
        } else if (ev.type === 'error') {
          apply((parts) => {
            parts.push({ kind: 'text', text: `\n\n_Error: ${ev.message}_` });
          });
        }
        // 'done' just terminates the stream — nothing to render.
      }
    } finally {
      abortRef.current = null;
      setRunning(false);
    }
  }

  function stop() {
    abortRef.current?.abort();
  }

  function newConversation() {
    abortRef.current?.abort();
    setMessages([]);
    setInput('');
  }

  const modelLabel = MODEL_LABELS[apiKey.model] ?? apiKey.model;

  const composer = (
    <div
      className="flex flex-col gap-1.5 rounded-2xl border border-[#dad7d3] bg-white p-3.5 pb-2.5 shadow-[0_1px_0_rgba(255,255,255,0.02)_inset,0_12px_28px_rgba(0,0,0,0.25)] transition-colors focus-within:border-[#6b6663]"
      data-running={running ? 'true' : 'false'}
    >
      <textarea
        ref={textareaRef}
        rows={1}
        value={input}
        placeholder="How can I help you today?"
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            send();
          }
        }}
        disabled={running}
        className="min-h-[24px] max-h-[220px] w-full resize-none border-0 bg-transparent px-1 pb-1.5 pt-1 font-[inherit] text-sm leading-normal text-[#1a1917] outline-none placeholder:text-[#8a8580]"
      />
      <div className="flex items-center gap-2">
        <button
          className="inline-grid h-7 w-7 place-items-center rounded-full border border-[#dad7d3] bg-transparent p-0 text-base leading-none text-[#3f3c3a] hover:border-[#6b6663] hover:text-[#1a1917]"
          type="button"
          tabIndex={-1}
          aria-label="Attach"
        >
          +
        </button>
        <span className="flex-1" />
        <button
          className="rounded-md border border-transparent bg-transparent px-2 py-1 text-[11px] tracking-wide text-[#3f3c3a] hover:text-[#1a1917]"
          type="button"
          onClick={onOpenSettings}
          title="Model & API key"
        >
          {modelLabel}
        </button>
        {running ? (
          <button
            className="inline-grid h-7 w-7 place-items-center rounded-full border border-[#1a1917] bg-[#1a1917] p-0 text-sm font-semibold leading-none text-[#f2f0ef] transition-colors hover:bg-[#3f3c3a] hover:border-[#3f3c3a]"
            type="button"
            onClick={stop}
            aria-label="Stop"
            title="Stop"
          >
            <span className="block h-2 w-2 rounded-[1px] bg-[#f2f0ef]" />
          </button>
        ) : (
          <button
            className="inline-grid h-7 w-7 place-items-center rounded-full border border-[#1a1917] bg-[#1a1917] p-0 text-sm font-semibold leading-none text-[#f2f0ef] transition-colors hover:bg-[#3f3c3a] hover:border-[#3f3c3a] disabled:cursor-not-allowed disabled:opacity-35"
            type="button"
            onClick={send}
            disabled={!input.trim()}
            aria-label="Send"
          >
            ↑
          </button>
        )}
      </div>
    </div>
  );

  return (
    <aside
      className="relative h-full overflow-hidden bg-[#f2efea] text-[#1a1917] data-[open=false]:pointer-events-none"
      data-open={open ? 'true' : 'false'}
      data-state={isIdle ? 'idle' : 'active'}
      aria-hidden={!open}
    >
      <div
        className="absolute inset-0 flex w-[520px] flex-col opacity-0 transition-opacity duration-100 ease-linear data-[open=true]:opacity-100 motion-reduce:transition-none"
        data-open={open ? 'true' : 'false'}
      >
        <div className="absolute left-[18px] top-[18px] z-10 flex items-center gap-2">
          <button
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-[#dad7d3] bg-white/70 py-1.5 pl-3.5 pr-2 text-xs text-[#3f3c3a] shadow-[0_6px_20px_rgba(0,0,0,0.08)] transition-colors hover:border-[#6b6663] hover:text-[#1a1917]"
            type="button"
            onClick={onClose}
            title="Exit edit mode"
          >
            <span>Exit edit mode</span>
            <span
              className="ml-0.5 inline-grid h-[18px] w-[18px] place-items-center rounded-full text-[10px] text-[#8a8580] [button:hover>&]:text-[#1a1917]"
              aria-hidden
            >
              ✕
            </span>
          </button>
          {!isIdle && (
            <button
              className="inline-flex items-center whitespace-nowrap rounded-full border border-[#dad7d3] bg-white/70 px-3 py-1.5 text-xs text-[#3f3c3a] shadow-[0_6px_20px_rgba(0,0,0,0.08)] transition-colors hover:border-[#6b6663] hover:text-[#1a1917]"
              type="button"
              onClick={newConversation}
              title="Start a new conversation"
            >
              New
            </button>
          )}
        </div>
        {isIdle ? (
          <div className="mx-auto flex w-full max-w-[640px] flex-1 flex-col justify-center gap-[22px] px-9 pb-16 pt-6">
            <h2 className="m-0 flex items-center gap-4 font-serif text-[32px] font-normal italic leading-tight tracking-tight text-[#1a1917]">
              <span className="text-[22px] not-italic leading-none text-[#d97757]" aria-hidden>
                ✦
              </span>
              Greetings, whoever you are
            </h2>
            <div>{composer}</div>
            {apiKey.apiKey ? (
              <p className="m-0 text-center text-xs leading-relaxed text-[#8a8580]">
                Try <em className="not-italic text-[#3f3c3a]">"Make this look like a Bloomberg terminal"</em> or{' '}
                <em className="not-italic text-[#3f3c3a]">"Hide everything except customers at risk."</em>
              </p>
            ) : (
              <p className="m-0 text-center text-xs leading-relaxed text-[#8a8580]">
                <button
                  type="button"
                  className="cursor-pointer border-0 bg-transparent p-0 font-[inherit] text-[#1a1917] underline decoration-[#dad7d3] underline-offset-[3px] hover:decoration-[#1a1917] hover:text-[#1a1917]"
                  onClick={onOpenSettings}
                >
                  Add a Gemini API key
                </button>{' '}
                to start.
              </p>
            )}
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-6 pb-4 pt-14">
              {messages.map((m, i) => (
                <MessageView key={i} message={m} index={i} />
              ))}
              {running && messages[messages.length - 1]?.parts.length === 0 && (
                <div className="mt-3.5 text-[12px] text-[#8a8580]">Thinking…</div>
              )}
            </div>
            <div className="flex-none px-6 pb-5 pt-3">{composer}</div>
          </div>
        )}
      </div>
    </aside>
  );
}

function MessageView({ message, index }: { message: ChatMessage; index: number }) {
  return (
    <div className={`text-[13px] leading-relaxed text-[#3f3c3a] ${index > 0 ? 'mt-3.5' : ''} ${message.role === 'user' ? 'text-right' : ''}`}>
      <strong
        className={`mb-1 block text-[10px] font-semibold uppercase tracking-[0.15em] ${ROLE_LABEL_TONE[message.role]}`}
      >
        {message.role}
      </strong>
      <div className="space-y-1.5">
        {message.parts.map((p, i) =>
          p.kind === 'text' ? (
            <div key={i} className="whitespace-pre-wrap">
              {p.text}
            </div>
          ) : (
            <ToolBubble key={i} part={p} />
          ),
        )}
      </div>
    </div>
  );
}

function ToolBubble({ part }: { part: Extract<ChatPart, { kind: 'tool' }> }) {
  const [open, setOpen] = useState(false);
  const summary = summariseToolCall(part);
  const dot =
    part.status === 'pending'
      ? 'bg-[#d97757] animate-pulse'
      : part.status === 'ok'
        ? 'bg-[#3f3c3a]'
        : 'bg-[#c0392b]';

  return (
    <div className="rounded-md border border-[#e6e3df] bg-white/60 text-[12px]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-[#3f3c3a] hover:text-[#1a1917]"
      >
        <span className={`inline-block h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden />
        <code className="font-mono text-[11px] text-[#1a1917]">{part.name}</code>
        <span className="truncate text-[11px] text-[#8a8580]">{summary}</span>
        <span className="ml-auto text-[10px] text-[#8a8580]" aria-hidden>
          {open ? '▾' : '▸'}
        </span>
      </button>
      {open && (
        <div className="border-t border-[#e6e3df] px-2.5 py-2 font-mono text-[11px] leading-relaxed text-[#3f3c3a]">
          {Object.keys(part.args).length > 0 && (
            <pre className="m-0 max-h-40 overflow-auto whitespace-pre-wrap break-words text-[#3f3c3a]">
              {JSON.stringify(part.args, null, 2)}
            </pre>
          )}
          {part.status === 'ok' && part.result !== undefined && (
            <pre className="m-0 mt-1 max-h-60 overflow-auto whitespace-pre-wrap break-words text-[#6b6663]">
              {part.result}
            </pre>
          )}
          {part.status === 'error' && part.error !== undefined && (
            <pre className="m-0 mt-1 max-h-60 overflow-auto whitespace-pre-wrap break-words text-[#c0392b]">
              {part.error}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}

function summariseToolCall(part: Extract<ChatPart, { kind: 'tool' }>): string {
  const path = typeof part.args.path === 'string' ? part.args.path : '';
  if (part.name === 'write_file' || part.name === 'writeFile') {
    const bytes = typeof part.args.contents === 'string' ? part.args.contents.length : null;
    const altBytes = typeof part.args.content === 'string' ? part.args.content.length : null;
    const size = bytes !== null ? ` (${bytes} chars)` : altBytes !== null ? ` (${altBytes} chars)` : '';
    return `${path}${size}`;
  }
  if (part.name === 'edit_file' || part.name === 'edit' || part.name === 'editFile') {
    return path ? `edit ${path}` : 'edit file';
  }
  if (part.name === 'view' || part.name === 'read_file' || part.name === 'readFile') {
    return path ? `view ${path}` : 'view';
  }
  if (part.name === 'grep') {
    const pattern = typeof part.args.pattern === 'string' ? part.args.pattern : '';
    return pattern ? `/${pattern}/` : 'search';
  }
  if (part.name === 'get_runtime_diagnostics' || part.name === 'getRuntimeDiagnostics') {
    return 'runtime logs';
  }
  if (part.name === 'restart_dev' || part.name === 'restartDev') return 'restart dev server';
  return path;
}
