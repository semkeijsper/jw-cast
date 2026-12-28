import { expect, it } from 'vitest';
import { pointerKeys } from '~/common/samsungRemote';

/** Each move is [x, y, milliseconds]; gives the keys that come out */
function keysOf(moves: [number, number, number][]) {
  const read = pointerKeys();
  return moves.map(([x, y, time]) => read(x, y, time)).filter(press => !!press).map(({ key, repeat }) => (repeat ? `${key} held` : key));
}

it.each([
  ['ArrowRight', [[0, 0, 0], [10, 1, 1000]]],
  ['ArrowLeft', [[50, 0, 0], [40, 0, 1000]]],
  ['ArrowDown', [[0, 0, 0], [2, 30, 1000]]],
  ['ArrowUp', [[0, 30, 0], [0, 0, 1000]]],
] as [string, [number, number, number][]][])('reads %s', (key, moves) => {
  expect(keysOf(moves)).toEqual([key]);
});

it('takes the moves of one press together', () => {
  expect(keysOf([[0, 0, 0], [10, 0, 1000], [20, 0, 1016], [30, 0, 1032], [40, 0, 1048]])).toEqual(['ArrowRight']);
});

it('takes the next press separately', () => {
  expect(keysOf([[0, 0, 0], [10, 0, 1000], [20, 0, 1200], [60, 0, 1216], [60, 10, 1400]])).toEqual(['ArrowRight', 'ArrowRight', 'ArrowDown']);
});

it('repeats while a key is held', () => {
  const moves = Array.from({ length: 60 }, (_, i): [number, number, number] => [i * 10, 0, 1000 + i * 16]);
  expect(keysOf(moves)).toEqual(['ArrowRight', 'ArrowRight held', 'ArrowRight held', 'ArrowRight held']);
});

it('ignores a move on the spot, which scrolling gives too', () => {
  expect(keysOf([[5, 5, 0], [5, 5, 1000], [6, 6, 2000], [6, 6, 3000]])).toEqual([]);
});
