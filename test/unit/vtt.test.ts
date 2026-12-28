import { expect, it } from 'vitest';
import { parseVtt } from '~/features/player/vtt';

it.each([
  ['00:00.000', 0],
  ['01:21.698', 81.698],
  ['1:02:03.000', 3723],
])('reads the time %s as %s seconds', (time, start) => {
  expect(parseVtt(`WEBVTT\n\n${time} --> 9:00:00.000 align:start\nText`)).toEqual([{ start, text: 'Text' }]);
});

it.each([
  ['<c.yellow>Hi</c>&nbsp;there<b>!</b>', 'Hi there!'],
  ['line one\nline two', 'line one line two'],
  ['line one\r\nline two\r\n', 'line one line two'],
  ['line one\u2028 line two', 'line one\u2028 line two'],
])('makes one line of %j', (lines, text) => {
  expect(parseVtt(`00:00.000 --> 00:01.000\n${lines}`)).toEqual([{ start: 0, text }]);
});

it('takes roll-up captions, which repeat their text, as one cue', () => {
  const raw = '00:00.000 --> 00:02.000\nsame text\n\n00:02.000 --> 00:05.000\nsame text';
  expect(parseVtt(raw)).toEqual([{ start: 0, text: 'same text' }]);
});

it('skips comments and cues without text', () => {
  const raw = 'WEBVTT\n\nNOTE a comment\n\n00:00.000 --> 00:01.000\n<b></b>\n\n00:01.000 --> 00:02.000\nkept';
  expect(parseVtt(raw)).toEqual([{ start: 1, text: 'kept' }]);
});

it('puts a block that is out of order in its place', () => {
  const raw = '00:09.000 --> 00:10.000\nlast\n\n00:01.000 --> 00:02.000\nfirst';
  expect(parseVtt(raw).map(cue => cue.text)).toEqual(['first', 'last']);
});
