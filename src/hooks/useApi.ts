import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, api } from '../services/api';

export type Query<T> = { data: T | null; error: string; loading: boolean; reload: () => Promise<void> };

/** Loads a path and keeps it in step with the address. Pass null to wait. */
export function useApi<T>(path: string | null): Query<T> {
  const [state, set] = useState<{ path: string | null; data: T | null; error: string }>({ path: null, data: null, error: '' });
  const latest = useRef(path);
  latest.current = path;
  const reload = useCallback(async () => {
    if (!path) return;
    try {
      const data = await api<T>(path);
      if (latest.current === path) set({ path, data, error: '' });
    } catch (e) {
      if (latest.current === path) set({ path, data: null, error: (e as Error).message });
    }
  }, [path]);
  useEffect(() => { void reload(); }, [reload]);
  const fresh = state.path === path;
  return { data: fresh ? state.data : null, error: fresh ? state.error : '', loading: !!path && !fresh, reload };
}

/** Runs one action at a time and collects its error messages. */
export function useAction() {
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [fields, setFields] = useState<Record<string, string>>({});
  const run = async (fn: () => Promise<unknown>): Promise<ApiError | null> => {
    if (busy) return null;
    setBusy(true); setError(''); setFields({});
    try { await fn(); return null; } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError(500, 'Something went wrong. Please try again.');
      setError(err.message); setFields(err.fields);
      setTimeout(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return err;
    } finally { setBusy(false); }
  };
  return { busy, error, fields, run, reset: () => { setError(''); setFields({}); } };
}
