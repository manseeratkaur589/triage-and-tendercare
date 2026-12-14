import { useCallback, useEffect, useRef, useState } from "react";

/**
 * State mirrored to localStorage and kept in sync across tabs. Starts from
 * `initial` on the server and first client render, then loads the stored value
 * after hydration (`ready` flips to true), so SSR markup always matches.
 */
export function usePersistentState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  const skipSave = useRef(true);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) setValue(JSON.parse(raw) as T);
    } catch {
      // unreadable storage: keep defaults
    }
    setReady(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key !== key || e.newValue === null) return;
      try {
        skipSave.current = true;
        setValue(JSON.parse(e.newValue) as T);
      } catch {
        // ignore malformed values from other tabs
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [key]);

  useEffect(() => {
    if (!ready) return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // quota exceeded (e.g. long voice notes): state stays in memory only
    }
  }, [key, value, ready]);

  const set = useCallback((next: T | ((prev: T) => T)) => setValue(next), []);
  return [value, set, ready] as const;
}
