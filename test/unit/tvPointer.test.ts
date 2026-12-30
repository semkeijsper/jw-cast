import { expect, it } from 'vitest';
import { edgeDirection, edgeSpeed } from '~/common/tvPointer';

it.each([
  [0, -1],
  [150, -1],
  [151, 0],
  [500, 0],
  [849, 0],
  [850, 1],
  [899, 1],
])('at %i scrolls %i', (at, direction) => {
  expect(edgeDirection(at, 100, 900, 50)).toBe(direction);
});

it('scrolls faster the longer it takes, up to a limit', () => {
  expect(edgeSpeed(1000, 0)).toBe(400);
  expect(edgeSpeed(1000, 2)).toBe(1000);
  expect(edgeSpeed(1000, 60)).toBe(2500);
});
