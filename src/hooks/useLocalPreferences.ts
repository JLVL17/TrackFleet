import { useMemo, useState } from 'react';

// Store only known preference fields; fleet operations remain in memory.
export function useLocalPreferences<T extends object>(key: string, defaults: T) {
  const loaded = useMemo<T>(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (!stored || typeof stored !== 'object') return defaults;
      return Object.assign(
        {},
        defaults,
        Object.fromEntries(
          Object.entries(defaults)
            .filter(
              ([field, fallback]) =>
                field in stored && typeof stored[field as keyof typeof stored] === typeof fallback,
            )
            .map(([field]) => [field, stored[field as keyof typeof stored]]),
        ),
      );
    } catch {
      return defaults;
    }
  }, [key, defaults]);
  const [entry, setEntry] = useState({ key, value: loaded });
  const value = entry.key === key ? entry.value : loaded;
  function save(next: T) {
    setEntry({ key, value: next });
    try {
      localStorage.setItem(key, JSON.stringify(next));
      return true;
    } catch {
      return false;
    }
  }
  return [value, save] as const;
}
