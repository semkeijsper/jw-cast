import type { Category } from '~/common/types';
import { expect, it } from 'vitest';
import { nextVideo } from '~/features/browse/nextVideo';

function row(key: string, ...lanks: string[]) {
  return ({ key, name: key, media: lanks.map(languageAgnosticNaturalKey => ({ languageAgnosticNaturalKey })) }) as Category;
}
const rows = [row('latest', 'a', 'b', 'c'), row('songs', 'x', 'b', 'y')];

it.each([
  ['the next one in the row it was chosen from', 'b', 'songs', 'y'],
  ['the next one in the first row that has it', 'b', undefined, 'c'],
  ['the row that has it, when another one was looked at last', 'x', 'latest', 'b'],
  ['nothing after the last one', 'c', 'latest', undefined],
  ['nothing for a video outside the rows', 'q', 'latest', undefined],
])('gives %s', (_, lank, rowKey, expected) => {
  expect(nextVideo(rows, lank, rowKey)?.languageAgnosticNaturalKey).toBe(expected);
});
