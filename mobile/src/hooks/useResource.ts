import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';

export type ResourceStatus = 'loading' | 'success' | 'error';

export interface Resource<T> {
  status: ResourceStatus;
  data: T | null;
  error: unknown;
  refreshing: boolean;
  /** Muat ulang. `silent` = pakai indikator pull-to-refresh, bukan skeleton. */
  reload: (opts?: { silent?: boolean }) => Promise<void>;
  setData: (updater: (prev: T | null) => T | null) => void;
}

/**
 * Pemuat data kecil dengan status eksplisit loading/success/error.
 * Request lama dibatalkan saat deps berubah atau komponen unmount, jadi tidak ada setState setelah unmount.
 */
export function useResource<T>(fetcher: (signal: AbortSignal) => Promise<T>, deps: DependencyList, enabled = true): Resource<T> {
  const [status, setStatus] = useState<ResourceStatus>('loading');
  const [data, setDataState] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  // Callers supply primitive filter values; this key changes when those values change.
  const dependencyKey = JSON.stringify(deps);

  const run = useCallback(async (silent: boolean) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    if (silent) setRefreshing(true);
    else setStatus('loading');
    try {
      const result = await fetcherRef.current(controller.signal);
      if (controller.signal.aborted) return;
      setDataState(result);
      setError(null);
      setStatus('success');
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(e);
      // Saat refresh gagal tapi data lama ada, tetap tampilkan data lama.
      setStatus((prev) => (silent && prev === 'success' ? 'success' : 'error'));
      if (silent) throw e;
    } finally {
      if (!controller.signal.aborted) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    queueMicrotask(() => {
      if (active) void run(false);
    });
    return () => {
      active = false;
      controllerRef.current?.abort();
    };
  }, [enabled, dependencyKey, run]);

  const reload = useCallback((opts?: { silent?: boolean }) => run(Boolean(opts?.silent)), [run]);
  const setData = useCallback((updater: (prev: T | null) => T | null) => setDataState((p) => updater(p)), []);

  return { status, data, error, refreshing, reload, setData };
}
