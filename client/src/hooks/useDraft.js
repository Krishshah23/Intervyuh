import { useCallback, useEffect, useRef, useState } from 'react';

const PREFIX = 'draft:';
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

export function readDraft(key) {
  if (!key) return null;
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const draft = JSON.parse(raw);
    if (!draft?.values || typeof draft.savedAt !== 'number' || Date.now() - draft.savedAt > MAX_AGE_MS) {
      localStorage.removeItem(PREFIX + key);
      return null;
    }
    return draft;
  } catch {
    return null;
  }
}

export function writeDraft(key, values) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ values, savedAt: Date.now() }));
  } catch {
    // Storage full or unavailable: autosave is best effort.
  }
}

export function removeDraft(key) {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // ignore
  }
}

export function clearAllDrafts() {
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key?.startsWith(PREFIX)) keys.push(key);
    }
    keys.forEach((key) => localStorage.removeItem(key));
  } catch {
    // ignore
  }
}

/**
 * Autosaves form values to localStorage so a closed tab or expired session
 * doesn't lose a long reflection.
 *
 * `savedDraft` is whatever was stored when the form opened (or null), so the
 * form can offer to restore it. `save` is debounced; `clear` removes the draft
 * (call it after a successful submit or when the user discards it).
 */
export function useDraft(key, { delay = 800 } = {}) {
  const [savedDraft, setSavedDraft] = useState(() => readDraft(key));
  const timer = useRef(null);
  const pending = useRef(null);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = null;
    if (pending.current && key) writeDraft(key, pending.current);
    pending.current = null;
  }, [key]);

  const save = useCallback(
    (values) => {
      if (!key) return;
      pending.current = values;
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, delay);
    },
    [key, delay, flush]
  );

  const clear = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = null;
    pending.current = null;
    removeDraft(key);
    setSavedDraft(null);
  }, [key]);

  const dismiss = useCallback(() => setSavedDraft(null), []);

  // Write any pending change when leaving the page or the form unmounts.
  useEffect(() => {
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [flush]);

  return { savedDraft, save, clear, dismiss };
}
