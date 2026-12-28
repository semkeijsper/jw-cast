/** How far somebody got in a video, in seconds */
export interface Watched {
  lank: string;
  position: number;
  duration: number;
}

const MAX = 12;

/** The list with this video in front, or without it when it only just started or is as good as finished */
export function withWatched(list: Watched[], watched: Watched): Watched[] {
  const others = list.filter(({ lank }) => lank !== watched.lank);
  const { position, duration } = watched;
  const isHalfway = position >= Math.min(30, duration * 0.1) && position < duration * 0.95;
  return isHalfway ? [watched, ...others].slice(0, MAX) : others;
}

/** What the browser saved, which can be of another version or damaged */
export function parseWatched(saved: string | null): Watched[] {
  try {
    const list: unknown = JSON.parse(saved ?? '[]');
    return Array.isArray(list)
      ? list.filter(item => typeof item?.lank === 'string' && item.position > 0 && item.duration > 0)
      : [];
  }
  catch {
    return [];
  }
}
