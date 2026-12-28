import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useWatchingStore } from '~/common/watching';

const a = { lank: 'a', position: 100, duration: 600 };
const b = { lank: 'b', position: 200, duration: 600 };

beforeEach(() => {
  localStorage.clear();
  setActivePinia(createPinia());
});
afterEach(() => vi.restoreAllMocks());

it('keeps what another tab saved', () => {
  const store = useWatchingStore();
  localStorage.setItem('jw_tvWatching', JSON.stringify([b]));
  store.save(a);
  expect(store.list).toEqual([a, b]);
  expect(JSON.parse(localStorage.getItem('jw_tvWatching')!)).toEqual([a, b]);
});

it('works for this visit when the browser blocks storage', () => {
  vi.stubGlobal('localStorage', {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  });
  const store = useWatchingStore();
  store.save(a);
  store.save(b);
  expect(store.list).toEqual([b, a]);
  vi.unstubAllGlobals();
});
