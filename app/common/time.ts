/** `1:02:03` or `2:03` */
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '0:00';
  }
  // From 01:02:03, without the zeros in front
  return new Date(seconds * 1000).toISOString().slice(11, 19).replace(/^0(?:0:0?)?/, '');
}
