import { expect, it } from 'vitest';
import { formatTime } from '~/common/time';

it.each([
  [0, '0:00'],
  [9.9, '0:09'],
  [59.999, '0:59'],
  [60, '1:00'],
  [600, '10:00'],
  [3599, '59:59'],
  [3600, '1:00:00'],
  [3723, '1:02:03'],
  [36_000, '10:00:00'],
  [-1, '0:00'],
  [Number.NaN, '0:00'],
  [Infinity, '0:00'],
])('writes %s seconds as %s', (seconds, text) => {
  expect(formatTime(seconds)).toBe(text);
});
