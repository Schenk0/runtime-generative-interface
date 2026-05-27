import { useState, type RefObject } from 'react';
import { clearSnapshots } from '../template/cache';
import type { Status } from '../hooks/useWebContainer';

interface Props {
  status: Status;
  detail: string | null;
  url: string | null;
  log: string;
  error: string | null;
  retry: () => void;
  iframeRef: RefObject<HTMLIFrameElement>;
}

const STAGE_ORDER: Status[] = [
  'booting',
  'mounting',
  'installing',
  'starting',
  'ready',
];

const STAGE_LABEL: Record<Status, string> = {
  idle: 'Initializing…',
  booting: 'Booting WebContainer',
  mounting: 'Mounting starter files',
  installing: 'Installing dependencies',
  starting: 'Starting dev server',
  ready: 'Ready',
  error: 'Something went wrong',
};

export function WebContainerFrame({ status, detail, url, log, error, retry, iframeRef }: Props) {
  const [showLog, setShowLog] = useState(false);
  const [clearing, setClearing] = useState(false);

  const showIframe = status === 'ready' && !!url;

  const stageIndex = STAGE_ORDER.indexOf(status);
  const isError = status === 'error';

  const onClearCacheAndRetry = async () => {
    setClearing(true);
    try {
      await clearSnapshots();
    } finally {
      setClearing(false);
      retry();
    }
  };

  return (
    <section className="relative flex min-w-0 flex-col overflow-hidden bg-bg contain-[layout_paint] transition-[margin,border-radius] duration-100 ease-linear group-data-[chat-open=true]:my-4 group-data-[chat-open=true]:mr-2 group-data-[chat-open=true]:rounded-xl group-data-[chat-open=true]:shadow-[inset_0_0_0_1px_rgb(0_0_0/0.18)] motion-reduce:transition-none">
      {showIframe && (
        <iframe
          ref={iframeRef}
          src={url!}
          title="PulseBoard dashboard"
          allow="cross-origin-isolated"
          className="h-full w-full border-0"
        />
      )}

      {!showIframe && (
        <div className="relative grid flex-1 place-items-center p-7">
          <div
            className={`flex w-[min(580px,100%)] flex-col gap-3 rounded-[10px] border bg-bg p-5 px-[22px] text-text shadow-[0_20px_40px_rgba(0,0,0,0.35)] ${
              isError ? 'border-[#7f1d1d]' : 'border-border'
            }`}
          >
            <div className="flex items-center gap-2.5 text-[13px] text-text">
              {isError ? (
                <span className="inline-grid h-[18px] w-[18px] place-items-center rounded-full bg-[#b91c1c] text-xs font-bold text-white">
                  !
                </span>
              ) : (
                <span
                  className="block h-3.5 w-3.5 animate-wc-spin rounded-full border-2 border-border border-t-stone-950"
                  aria-hidden
                />
              )}
              <strong>{STAGE_LABEL[status]}</strong>
            </div>

            {!isError && (
              <div className="flex gap-1.5" aria-hidden>
                {STAGE_ORDER.slice(0, -1).map((s, i) => {
                  const reached = stageIndex >= i;
                  const isCurrent = status === s;
                  const base = 'h-2 w-2 rounded-full';
                  const fill = reached ? 'bg-stone-950' : 'bg-border';
                  const ring = isCurrent ? 'shadow-[0_0_0_3px_rgba(242,240,239,0.18)]' : '';
                  return (
                    <span
                      key={s}
                      className={`${base} ${fill} ${ring}`.trim()}
                      title={STAGE_LABEL[s]}
                    />
                  );
                })}
              </div>
            )}

            {detail && !isError && (
              <p className="m-0 text-xs text-text-dim">{detail}</p>
            )}

            {isError && (
              <>
                <pre className="m-0 max-h-40 overflow-auto whitespace-pre-wrap rounded-md border border-border bg-surface p-2.5 px-3 font-mono text-xs text-[#fecaca]">
                  {error}
                </pre>
                <div className="flex gap-2">
                  <button
                    className="rounded-md border border-stone-950 bg-stone-950 px-3 py-1.5 text-xs font-medium text-inverse transition-colors hover:border-stone-800 hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-50"
                    onClick={retry}
                    disabled={clearing}
                  >
                    Retry
                  </button>
                  <button
                    className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text-dim transition-colors hover:border-stone-400 hover:text-text disabled:cursor-not-allowed disabled:opacity-50"
                    onClick={onClearCacheAndRetry}
                    disabled={clearing}
                  >
                    {clearing ? 'Clearing…' : 'Clear cache & retry'}
                  </button>
                </div>
                <p className="m-0 text-[11px] text-text-muted">
                  If retry doesn't help, the WebContainer runtime itself may have failed to boot
                  (most often because the page lost its cross-origin-isolated context). Try a
                  full page refresh.
                </p>
              </>
            )}

            {log && (
              <details
                className="mt-1 text-[11px] text-text-muted"
                open={showLog}
                onToggle={(e) => setShowLog((e.target as HTMLDetailsElement).open)}
              >
                <summary className="cursor-pointer select-none py-1">
                  {showLog ? 'Hide' : 'Show'} logs
                </summary>
                <pre className="mt-1.5 max-h-[220px] overflow-auto whitespace-pre-wrap rounded-md border border-border bg-surface p-2.5 px-3 font-mono text-[11px] text-text-dim">
                  {log}
                </pre>
              </details>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
