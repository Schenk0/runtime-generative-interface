import { useEffect, useState } from 'react';

const KEY_STORAGE = 'fos:gemini:v1';
const MODEL_STORAGE = 'fos:model:v1';
export const AVAILABLE_MODELS = ['gemini-3-flash-preview', 'gemini-3.1-pro-preview'] as const;
export const DEFAULT_MODEL = 'gemini-3.1-pro-preview';
const LEGACY_MODEL_ALIASES: Record<string, (typeof AVAILABLE_MODELS)[number]> = {
  'gemini-3-flash': 'gemini-3-flash-preview',
  'gemini-2.5-flash': 'gemini-3-flash-preview',
  'gemini-2.5-pro': 'gemini-3.1-pro-preview',
};

function normalizeModel(model: string | null) {
  if (!model) return DEFAULT_MODEL;
  const mapped = LEGACY_MODEL_ALIASES[model] ?? model;
  return AVAILABLE_MODELS.includes(mapped as (typeof AVAILABLE_MODELS)[number]) ? mapped : DEFAULT_MODEL;
}

export interface ApiKeyState {
  apiKey: string | null;
  setApiKey: (k: string | null) => void;
  model: string;
  setModel: (m: string) => void;
}

export function useApiKey(): ApiKeyState {
  const [apiKey, setApiKeyState] = useState<string | null>(() => {
    return localStorage.getItem(KEY_STORAGE);
  });
  const [model, setModelState] = useState<string>(() => {
    return normalizeModel(localStorage.getItem(MODEL_STORAGE));
  });

  useEffect(() => {
    if (apiKey) localStorage.setItem(KEY_STORAGE, apiKey);
    else localStorage.removeItem(KEY_STORAGE);
  }, [apiKey]);

  useEffect(() => {
    localStorage.setItem(MODEL_STORAGE, model);
  }, [model]);

  useEffect(() => {
    const normalized = normalizeModel(model);
    if (normalized !== model) {
      setModelState(normalized);
    }
  }, [model]);

  return {
    apiKey,
    setApiKey: setApiKeyState,
    model,
    setModel: (nextModel) => setModelState(normalizeModel(nextModel)),
  };
}
