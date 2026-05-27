import { useEffect, useRef, useState } from 'react';
import { WebContainerFrame } from './components/WebContainerFrame';
import { ChatPanel } from './components/ChatPanel';
import { SettingsDialog } from './components/SettingsDialog';
import { useApiKey } from './hooks/useApiKey';
import { useWebContainer } from './hooks/useWebContainer';

export default function App() {
  const [chatOpen, setChatOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const apiKey = useApiKey();
  const wc = useWebContainer();

  // Freeze the dashboard iframe for the duration of the chat-toggle transition.
  //
  // Two things happen at once. (1) We pin its pixel dimensions so the dashboard
  // inside doesn't re-run its responsive layout per frame as the grid columns
  // and section margin animate. (2) We hide it with visibility:hidden.
  //
  // The hide is the load-bearing part. The iframe points at a WebContainer URL,
  // which is cross-origin, so Chrome runs it in its own renderer process. While
  // it's visible and overflowing the shrinking section, every animation frame
  // forces an IPC roundtrip to update the iframe's clip rect and re-composite
  // its surface — which is what makes opening edit mode feel laggy once the WC
  // is up. (Closing is fast because the iframe is the smaller side and never
  // overflows during the animation, so no per-frame re-clip happens.) Hiding
  // the iframe lets the browser skip that work entirely; the section's bg-bg
  // backdrop matches the dashboard body's color, so visually the user just sees
  // the same dark rectangle they would have seen anyway. After unlock the
  // iframe pops back at its new natural size and reflows once.
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const lockTimeoutRef = useRef<number | null>(null);

  const lockIframeForToggle = () => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // If already locked from a recent toggle, just extend the unlock timer so
    // a rapid open/close/open sequence doesn't drop the lock mid-animation.
    if (lockTimeoutRef.current !== null) {
      window.clearTimeout(lockTimeoutRef.current);
    } else {
      const rect = iframe.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      iframe.style.width = `${rect.width}px`;
      iframe.style.height = `${rect.height}px`;
      iframe.style.pointerEvents = 'none';
      iframe.style.visibility = 'hidden';
    }

    lockTimeoutRef.current = window.setTimeout(() => {
      const el = iframeRef.current;
      if (el) {
        el.style.width = '';
        el.style.height = '';
        el.style.pointerEvents = '';
        el.style.visibility = '';
      }
      lockTimeoutRef.current = null;
    }, 180);
  };

  const openChat = () => {
    lockIframeForToggle();
    setChatOpen(true);
  };

  const closeChat = () => {
    lockIframeForToggle();
    setChatOpen(false);
  };

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (settingsOpen) setSettingsOpen(false);
        else if (chatOpen) closeChat();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chatOpen, settingsOpen]);

  return (
    <div
      className="group relative h-screen overflow-hidden bg-bg grain-overlay data-[chat-open=true]:bg-[#f2efea]"
      data-chat-open={chatOpen ? 'true' : 'false'}
    >
      <main className="relative z-2 grid h-full min-h-0 grid-cols-[0px_1fr] overflow-hidden transition-[grid-template-columns] duration-100 ease-linear group-data-[chat-open=true]:grid-cols-[520px_1fr] motion-reduce:transition-none">
        <ChatPanel
          open={chatOpen}
          webcontainer={wc.instance}
          apiKey={apiKey}
          onOpenSettings={() => setSettingsOpen(true)}
          onClose={closeChat}
        />
        <WebContainerFrame
          status={wc.status}
          detail={wc.detail}
          url={wc.url}
          log={wc.log}
          error={wc.error}
          retry={wc.retry}
          iframeRef={iframeRef}
        />
      </main>

      <div className="pointer-events-none absolute left-[18px] top-[18px] z-60">
        <button
          className="pointer-events-none inline-flex -translate-y-1 items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium tracking-wide text-text opacity-0 shadow-[0_6px_20px_rgba(0,0,0,0.35)] transition-[opacity,transform,colors] duration-100 ease-linear hover:border-stone-400 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-50 data-[visible=true]:pointer-events-auto data-[visible=true]:translate-y-0 data-[visible=true]:opacity-100 motion-reduce:transition-none"
          data-visible={!chatOpen}
          type="button"
          onClick={openChat}
          title="Edit the dashboard with the agent"
        >
          <span className="text-sm leading-none text-text-dim" aria-hidden>◓</span>
          Edit mode
        </button>
      </div>

      {settingsOpen && (
        <SettingsDialog onClose={() => setSettingsOpen(false)} apiKey={apiKey} />
      )}
    </div>
  );
}
