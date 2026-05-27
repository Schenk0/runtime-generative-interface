import { useCallback, useEffect, useState } from 'react';
import type { WebContainerProcess } from '@webcontainer/api';
import { WebContainer } from '@webcontainer/api';
import { loadTemplateTree } from '../template/loader';

export type Status =
  | 'idle'
  | 'booting'
  | 'mounting'
  | 'installing'
  | 'starting'
  | 'ready'
  | 'error';

export interface State {
  status: Status;
  detail: string | null;
  url: string | null;
  log: string;
  instance: WebContainer | null;
  error: string | null;
}

export interface UseWebContainer extends State {
  retry: () => void;
  restart: () => Promise<string>;
}

const LOG_BUDGET = 8000;
const RUNTIME_LOG_BUDGET = 40_000;

// npm and friends emit ANSI cursor-control (CSI \x1b[…m, OSC \x1b]…), plus
// in-place spinner frames using \r and \b. Strip the ANSI noise and honor
// the cursor controls so spinner frames overwrite themselves instead of
// accumulating as a long ribbon of `|/-\`.
const ANSI_CSI = /\x1b\[[0-9;?]*[a-zA-Z]/g;
const ANSI_OSC = /\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g;

interface LogProcessor {
  push: (chunk: string) => string; // returns the slice ready to append to the displayed log
}

function makeLogProcessor(): LogProcessor {
  // The "current line" is the in-progress line that future \r / \b can rewrite.
  // Only complete lines (terminated by \n) get returned as flushed output.
  let current = '';

  return {
    push(chunk: string) {
      const cleaned = chunk.replace(ANSI_OSC, '').replace(ANSI_CSI, '');
      let flushed = '';
      for (let i = 0; i < cleaned.length; i++) {
        const c = cleaned[i];
        if (c === '\n') {
          flushed += current + '\n';
          current = '';
        } else if (c === '\r') {
          // \r\n: skip the \r and let the \n do the flushing.
          if (cleaned[i + 1] === '\n') continue;
          // Bare \r: cursor returns to column 0 — wipe the in-progress line.
          current = '';
        } else if (c === '\b') {
          current = current.slice(0, -1);
        } else {
          current += c;
        }
      }
      return flushed;
    },
  };
}

// WebContainer.boot() can only be called once per page. The library tracks its
// own singleton internally and throws "Only a single WebContainer instance can
// be booted" if you call boot() twice. Module-level state is NOT enough: in
// dev, Vite HMR can re-evaluate this module after an unrelated edit, which
// would reset our local `bootPromise` to null while the underlying WC is still
// alive. Stash everything on globalThis so the singleton survives HMR.
interface WcGlobal {
  bootPromise: Promise<WebContainer> | null;
  instance: WebContainer | null;
  devProcess: WebContainerProcess | null;
  runtimeLog: string;
  appendLog: ((chunk: string) => void) | null;
}
declare global {
  // eslint-disable-next-line no-var
  var __fosWc__: WcGlobal | undefined;
}
const wcGlobal: WcGlobal = (globalThis.__fosWc__ ??= {
  bootPromise: null,
  instance: null,
  devProcess: null,
  runtimeLog: '',
  appendLog: null,
});

function appendRuntimeLog(chunk: string) {
  if (!chunk) return;
  wcGlobal.runtimeLog = (wcGlobal.runtimeLog + chunk).slice(-RUNTIME_LOG_BUDGET);
}

export function getRuntimeDiagnostics(tailLines = 120) {
  const lines = wcGlobal.runtimeLog
    .split('\n')
    .map((line) => line.trimEnd())
    .filter((line) => line.length > 0);
  if (lines.length === 0) {
    return 'Runtime diagnostics are not available yet.';
  }
  return lines.slice(-Math.max(1, tailLines)).join('\n');
}

function bootOnce(): Promise<WebContainer> {
  if (!wcGlobal.bootPromise) wcGlobal.bootPromise = WebContainer.boot();
  return wcGlobal.bootPromise;
}

function pipeOutput(proc: WebContainerProcess, append: (chunk: string) => void) {
  proc.output
    .pipeTo(new WritableStream({ write: (chunk) => append(chunk) }))
    .catch(() => {
      // Pipe ends when the process is killed; nothing to do.
    });
}

/**
 * Kill and respawn the dev server. Exposed for the agent's `restart_dev` tool.
 * The respawned process is re-piped into the shared log stream so both the UI
 * panel and runtime diagnostics tool continue to receive fresh output.
 */
export async function restartDevServer(): Promise<string> {
  if (!wcGlobal.instance) throw new Error('WebContainer is not booted yet.');
  if (wcGlobal.devProcess) {
    try {
      wcGlobal.devProcess.kill();
    } catch {
      // Process already dead — fall through and respawn.
    }
    wcGlobal.devProcess = null;
  }
  wcGlobal.devProcess = await wcGlobal.instance.spawn('npm', ['run', 'dev']);
  if (wcGlobal.appendLog) {
    pipeOutput(wcGlobal.devProcess, wcGlobal.appendLog);
  }
  return 'Dev server restarted.';
}

export function useWebContainer(): UseWebContainer {
  const [state, setState] = useState<State>({
    status: 'idle',
    detail: null,
    url: null,
    log: '',
    instance: null,
    error: null,
  });
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    const logProc = makeLogProcessor();
    const append = (chunk: string) => {
      if (cancelled) return;
      const flushed = logProc.push(chunk);
      if (!flushed) return;
      appendRuntimeLog(flushed);
      setState((s) => ({ ...s, log: (s.log + flushed).slice(-LOG_BUDGET) }));
    };
    wcGlobal.appendLog = append;
    const setStage = (status: Status, detail: string | null = null) => {
      if (cancelled) return;
      setState((s) => ({ ...s, status, detail, error: null }));
    };

    (async () => {
      try {
        setStage('booting', 'Cold-starting the in-browser runtime…');
        const wc = await bootOnce();
        if (cancelled) return;
        wcGlobal.instance = wc;
        setState((s) => ({ ...s, instance: wc }));

        setStage('mounting', 'Mounting starter files…');
        const tree = loadTemplateTree();
        await wc.mount(tree);
        if (cancelled) return;

        // Listen once for the dev server URL. The listener closes over the
        // current attempt's `cancelled` flag — stale listeners from prior
        // retries are gated by their own (already-true) flag.
        wc.on('server-ready', (port, url) => {
          if (cancelled) return;
          if (port === 5173) {
            setState((s) => ({
              ...s,
              status: 'ready',
              url,
              instance: wc,
              detail: null,
              error: null,
            }));
          }
        });

        // Always run a clean `npm install`. We tried caching node_modules in
        // IndexedDB (see template/cache.ts) but the wc.export/mount roundtrip
        // doesn't preserve enough metadata for the binstubs in node_modules/.bin
        // to actually run after restore — neither `npm install --offline` nor
        // `npm rebuild` reliably fixed it. Slow but correct beats fast but
        // broken. See FEATURES.md §3 for what the cache approach would need.
        //
        // `--include=dev` is required: WebContainer sets NODE_ENV=production
        // by default, which would otherwise skip the devDependencies the dev
        // script needs (concurrently, vite, @vitejs/plugin-react).
        setStage('installing', 'Running npm install (~30s on every visit)…');
        const install = await wc.spawn('npm', ['install', '--include=dev', '--no-audit', '--no-fund']);
        pipeOutput(install, append);
        const installCode = await install.exit;
        if (cancelled) return;
        if (installCode !== 0) throw new Error(`npm install exited with code ${installCode}.`);

        setStage('starting', 'Starting Vite + mock backend…');
        if (wcGlobal.devProcess) {
          try {
            wcGlobal.devProcess.kill();
          } catch {
            /* ignore */
          }
        }
        const dev = await wc.spawn('npm', ['run', 'dev']);
        pipeOutput(dev, append);
        wcGlobal.devProcess = dev;

        // If the dev process exits before `server-ready` fires, surface it as
        // an error instead of leaving the user stuck on the 'starting' stage.
        dev.exit.then((code) => {
          if (cancelled) return;
          setState((s) => {
            if (s.status === 'ready') return s; // server-ready already won
            return {
              ...s,
              status: 'error',
              detail: null,
              error: `Dev server exited with code ${code} before becoming ready. Check the logs below — this often means a missing dependency.`,
            };
          });
        });
        // The 'server-ready' listener above will flip status to 'ready' on success.
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        appendRuntimeLog(`[error] ${msg}\n`);
        setState((s) => ({
          ...s,
          status: 'error',
          error: msg,
          detail: null,
          log: s.log + '\n[error] ' + msg + '\n',
        }));
      }
    })();

    return () => {
      cancelled = true;
      if (wcGlobal.appendLog === append) {
        wcGlobal.appendLog = null;
      }
    };
  }, [attempt]);

  return { ...state, retry, restart: restartDevServer };
}
