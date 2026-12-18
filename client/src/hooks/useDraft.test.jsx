import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAllDrafts, readDraft, useDraft, writeDraft } from './useDraft';

describe('useDraft', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('saves after a pause in typing, not on every keystroke', () => {
    const { result } = renderHook(() => useDraft('u1:interview:new', { delay: 500 }));
    act(() => result.current.save({ company: 'A' }));
    act(() => result.current.save({ company: 'Ac' }));
    expect(readDraft('u1:interview:new')).toBeNull();
    act(() => vi.advanceTimersByTime(500));
    expect(readDraft('u1:interview:new').values).toEqual({ company: 'Ac' });
  });

  it('offers the stored draft when the form opens, and clear() removes it', () => {
    writeDraft('u1:interview:abc', { company: 'Saved' });
    const { result } = renderHook(() => useDraft('u1:interview:abc'));
    expect(result.current.savedDraft.values).toEqual({ company: 'Saved' });
    act(() => result.current.clear());
    expect(result.current.savedDraft).toBeNull();
    expect(readDraft('u1:interview:abc')).toBeNull();
  });

  it('writes a pending change when the form unmounts', () => {
    const { result, unmount } = renderHook(() => useDraft('u1:x'));
    act(() => result.current.save({ company: 'Unsaved' }));
    unmount();
    expect(readDraft('u1:x').values).toEqual({ company: 'Unsaved' });
  });

  it('ignores drafts older than two weeks', () => {
    localStorage.setItem('draft:old', JSON.stringify({ values: { a: 1 }, savedAt: Date.now() - 15 * 24 * 3600 * 1000 }));
    expect(readDraft('old')).toBeNull();
    expect(localStorage.getItem('draft:old')).toBeNull();
  });

  it('does nothing without a key', () => {
    const { result } = renderHook(() => useDraft(null));
    act(() => result.current.save({ a: 1 }));
    act(() => vi.runAllTimers());
    expect(localStorage.length).toBe(0);
  });

  it('clearAllDrafts removes only drafts', () => {
    writeDraft('a', { x: 1 });
    writeDraft('b', { x: 2 });
    localStorage.setItem('theme', 'dark');
    clearAllDrafts();
    expect(readDraft('a')).toBeNull();
    expect(readDraft('b')).toBeNull();
    expect(localStorage.getItem('theme')).toBe('dark');
  });
});
