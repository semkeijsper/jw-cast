import { describe, expect, it } from 'vitest';
import { parseVtt } from '~/features/player/vtt';

describe('parseVtt', () => {
  it('parses a single cue without an hours component', () => {
    const cues = parseVtt('WEBVTT\n\n00:00.000 --> 00:02.500\nHello world');
    expect(cues).toEqual([{ start: 0, text: 'Hello world' }]);
  });

  it('parses timing with an hours component', () => {
    const cues = parseVtt('1:02:03.000 --> 1:02:04.000\nLate cue');
    expect(cues[0]!.start).toBe(3723);
  });

  it('gives the start to the millisecond', () => {
    expect(parseVtt('01:21.698 --> 01:24.000\nExact')[0]!.start).toBe(81.698);
  });

  it('strips markup tags and decodes &nbsp;', () => {
    const cues = parseVtt('00:00.000 --> 00:01.000\n<c.yellow>Hi</c>&nbsp;there<b>!</b>');
    expect(cues[0]!.text).toBe('Hi there!');
  });

  it('joins multi-line cue text with a space', () => {
    const cues = parseVtt('00:00.000 --> 00:01.000\nline one\nline two');
    expect(cues[0]!.text).toBe('line one line two');
  });

  it('keeps a text whole that has a line separator inside', () => {
    const text = 'line one\u2028 line two';
    expect(parseVtt(`00:00.000 --> 00:01.000\n${text}`)).toEqual([{ start: 0, text }]);
  });

  it('takes roll-up captions, which repeat their text, as one cue', () => {
    const raw = [
      '00:00.000 --> 00:02.000',
      'same text',
      '',
      '00:02.000 --> 00:05.000',
      'same text',
    ].join('\n');
    const cues = parseVtt(raw);
    expect(cues).toEqual([{ start: 0, text: 'same text' }]);
  });

  it('skips blocks without a timing line and cues with empty text', () => {
    const raw = [
      'WEBVTT',
      '',
      'NOTE just a comment',
      '',
      '00:00.000 --> 00:01.000',
      '<b></b>',
      '',
      '00:01.000 --> 00:02.000',
      'kept',
    ].join('\n');
    const cues = parseVtt(raw);
    expect(cues).toEqual([{ start: 1, text: 'kept' }]);
  });

  it('normalizes CRLF line endings', () => {
    const cues = parseVtt('00:00.000 --> 00:01.000\r\ncrlf cue\r\n');
    expect(cues[0]!.text).toBe('crlf cue');
  });
});
