import type { Category, Video } from '~/common/types';

/** The video after this one in its row. A video can be in more rows, and `rowKey` is the one it was chosen from */
export function nextVideo(rows: Category[], lank: string, rowKey?: string): Video | undefined {
  const indexIn = (row: Category) => row.media.findIndex(video => video.languageAgnosticNaturalKey === lank);
  const row = rows
    .toSorted((a, b) => Number(b.key === rowKey) - Number(a.key === rowKey))
    .find(candidate => indexIn(candidate) !== -1);
  return row?.media[indexIn(row) + 1];
}
