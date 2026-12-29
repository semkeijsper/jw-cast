import { describe, expect, it } from 'vitest';
import { isBackKey, isTv, mediaKey, nextInDirection, seekStep } from '~/common/tv';

describe('isTv', () => {
  it.each([
    ['Samsung', 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.5) AppleWebKit/537.36 (KHTML, like Gecko) 85.0.4183.93/6.5 TV Safari/537.36'],
    ['LG', 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/87.0.4280.88 Safari/537.36 WebAppManager'],
    ['Sony', 'Mozilla/5.0 (Linux; Android 10; BRAVIA 4K UR2) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'],
    ['Android TV', 'Mozilla/5.0 (Linux; Android 11; Smart TV Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'],
  ])('knows a TV of %s', (_, userAgent) => {
    expect(isTv(userAgent)).toBe(true);
  });

  it.each([
    ['a computer', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'],
    ['an iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'],
    ['a Samsung phone', 'Mozilla/5.0 (Linux; Android 15; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36'],
  ])('does not take %s for one', (_, userAgent) => {
    expect(isTv(userAgent)).toBe(false);
  });
});

it.each([
  [{ key: 'Escape', keyCode: 27 }, true],
  [{ key: 'GoBack', keyCode: 461 }, true],
  [{ key: 'Unidentified', keyCode: 461 }, true],
  [{ key: 'XF86Back', keyCode: 10_009 }, true],
  [{ key: 'Enter', keyCode: 13 }, false],
])('tells whether %o is Back', (event, back) => {
  expect(isBackKey(event)).toBe(back);
});

it.each([[19, 'pause'], [415, 'play'], [10_252, 'toggle'], [413, 'stop'], [412, 'rewind'], [417, 'forward'], [13, undefined]])(
  'reads button %i of a remote as %s', (keyCode, asked) => {
    expect(mediaKey({ keyCode })).toBe(asked);
  });

describe('nextInDirection', () => {
  const box = (left: number, top: number, width = 100, height = 50) =>
    ({ left, top, right: left + width, bottom: top + height });
  // Two buttons at the top right, and two rows of cards that scroll on their own
  const search = box(300, 0, 50, 20);
  const settings = box(360, 0, 40, 20);
  const upper = [box(0, 50), box(110, 50), box(220, 50), box(330, 50)];
  const lower = [box(-110, 150), box(0, 150), box(110, 150), box(220, 150)];
  const all = [search, settings, ...upper, ...lower];

  it.each([
    ['the next card', upper[0]!, 'ArrowRight', upper[1]],
    ['the previous card, also out of sight', lower[1]!, 'ArrowLeft', lower[0]],
    ['the card below', upper[2]!, 'ArrowDown', lower[3]],
    ['the card above', lower[2]!, 'ArrowUp', upper[1]],
    ['the closest button in the bar', upper[0]!, 'ArrowUp', search],
    ['the other button', search, 'ArrowRight', settings],
    ['the row under the bar', settings, 'ArrowDown', upper[3]],
    ['nothing at the end of a row', upper[3]!, 'ArrowRight', undefined],
    ['nothing below the last row', lower[1]!, 'ArrowDown', undefined],
    ['nothing for another key', upper[0]!, 'Enter', undefined],
  ])('goes to %s', (_, from, key, to) => {
    expect(nextInDirection(key, from, all.filter(rect => rect !== from))).toBe(to);
  });

  it('reaches a lower box that overlaps a bit, as an enlarged card does', () => {
    const below = box(0, 95);
    expect(nextInDirection('ArrowDown', upper[0]!, [below])).toBe(below);
  });
});

it.each([[0, 10], [4, 10], [5, 20], [24, 50], [25, 60], [500, 60]])('after %i repeats of a held key goes %i seconds further', (repeats, step) => {
  expect(seekStep(repeats)).toBe(step);
});
