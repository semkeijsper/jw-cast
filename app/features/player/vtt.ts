export interface Cue {
  start: number;
  text: string;
}

// [^\n] and not a dot, which stops at the U+2028 that some files have inside a line
const CUE = /(?:(\d+):)?(\d+):(\d+\.\d+)\s+-->.*\n((?:[^\n]+\n?)*)/g;

export function parseVtt(raw: string): Cue[] {
  const cues: Cue[] = [];
  for (const [, hours = 0, minutes, seconds, lines] of raw.replace(/\r\n/g, '\n').matchAll(CUE)) {
    const text = lines!.replace(/<.+?>/g, '').replace(/&nbsp;/g, ' ').replace(/\s*\n\s*/g, ' ').trim();
    // Roll-up captions repeat the same text in consecutive cues
    if (text && text !== cues.at(-1)?.text) {
      const start = Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
      // To the millisecond: a player that seeks to 81.69800000000001 stops just before it
      cues.push({ start: Number(start.toFixed(3)), text });
    }
  }
  // Some files have a block out of order
  cues.sort((a, b) => a.start - b.start);
  return cues;
}
