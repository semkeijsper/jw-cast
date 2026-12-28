import { expect, it } from 'vitest';
import { parseWatched, withWatched } from '~/common/watched';

const at = (lank: string, position: number, duration = 600) => ({ lank, position, duration });

it('puts the last video in front, and each only once', () => {
  expect(withWatched([at('a', 100), at('b', 200)], at('b', 300))).toEqual([at('b', 300), at('a', 100)]);
});

it.each([
  ['only just started', at('a', 20)],
  ['is as good as finished', at('a', 580)],
  ['ended', at('a', 600)],
])('forgets a video that %s', (_, watched) => {
  expect(withWatched([at('a', 100), at('b', 200)], watched)).toEqual([at('b', 200)]);
});

it('keeps a short video that is halfway', () => {
  expect(withWatched([], at('a', 20, 60))).toEqual([at('a', 20, 60)]);
});

it('keeps the last twelve', () => {
  const list = Array.from({ length: 12 }, (_, index) => at(`v${index}`, 100));
  const next = withWatched(list, at('new', 100));
  expect(next).toHaveLength(12);
  expect(next[0]!.lank).toBe('new');
});

it.each([null, '', '{', '{}', '[null]', '[{"lank":1}]', '[{"lank":"a","position":"x","duration":9}]'])('reads %s as nothing', saved => {
  expect(parseWatched(saved)).toEqual([]);
});

it('reads what was saved', () => {
  expect(parseWatched(JSON.stringify([at('a', 100)]))).toEqual([at('a', 100)]);
});
