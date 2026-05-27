import { useState } from 'react';
import { AVAILABLE_MODELS, type ApiKeyState } from '../hooks/useApiKey';

interface Props {
  apiKey: ApiKeyState;
  onClose: () => void;
}

export function SettingsDialog({ apiKey, onClose }: Props) {
  const [draftKey, setDraftKey] = useState(apiKey.apiKey ?? '');
  const [draftModel, setDraftModel] = useState(apiKey.model);

  function save() {
    apiKey.setApiKey(draftKey.trim() || null);
    apiKey.setModel(draftModel);
    onClose();
  }

  const inputBase =
    'rounded-md border border-border bg-surface px-2 py-2 text-[13px] font-[inherit] text-text outline-none focus:border-stone-400';
  const labelBase =
    'text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted';
  const buttonBase =
    'rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium tracking-wide text-text-dim transition-colors hover:border-stone-400 hover:text-text disabled:cursor-not-allowed disabled:opacity-50';
  const buttonPrimary =
    'rounded-md border border-stone-950 bg-stone-950 px-3 py-1.5 text-xs font-medium tracking-wide text-inverse transition-colors hover:border-stone-800 hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-50';

  return (
    <div
      className="fixed inset-0 z-100 grid place-items-center bg-black/60 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-[460px] max-w-[90vw] rounded-[10px] border border-border bg-bg p-5 shadow-[0_22px_56px_rgba(0,0,0,0.55)]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="m-0 text-[19px] font-light tracking-tight">Settings</h2>
        <p className="mt-2 text-[13px] leading-relaxed text-text-muted">
          Your key is stored only in this browser's localStorage and is sent
          directly to Google's API. No proxy. No telemetry.
        </p>

        <div className="mb-3 mt-4 flex flex-col gap-1">
          <label className={labelBase}>Gemini API key</label>
          <input
            type="password"
            value={draftKey}
            onChange={(e) => setDraftKey(e.target.value)}
            placeholder="AIza..."
            autoFocus
            className={inputBase}
          />
          <small className="mt-0.5 text-[11px] text-text-muted">
            Get one at{' '}
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="text-text-dim underline decoration-border underline-offset-2 hover:decoration-text"
            >
              aistudio.google.com/apikey
            </a>
          </small>
        </div>

        <div className="mb-3 flex flex-col gap-1">
          <label className={labelBase}>Model</label>
          <select
            value={draftModel}
            onChange={(e) => setDraftModel(e.target.value)}
            className={inputBase}
          >
            {AVAILABLE_MODELS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button className={buttonBase} onClick={onClose}>
            Cancel
          </button>
          <button className={buttonPrimary} onClick={save}>
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
