import type { MediaFile, Video } from '~/common/types';
import { describe, expect, it } from 'vitest';
import { bestFile, downloadableFiles } from '~/common/api';

function video(labels: string[]): Video {
  return { files: labels.map(label => ({ label } as MediaFile)) } as Video;
}

describe('downloadableFiles', () => {
  it('hides the 144p low-bandwidth fallback', () => {
    expect(downloadableFiles(video(['1080p', '144p', '480p'])).map(f => f.label))
      .toEqual(['1080p', '480p']);
  });

  it('returns an empty array for a null video', () => {
    expect(downloadableFiles(null)).toEqual([]);
  });
});

describe('bestFile', () => {
  it('picks the highest quality, which jw.org lists last', () => {
    expect(bestFile(video(['144p', '240p', '720p']))?.label).toBe('720p');
  });

  it('has nothing to pick without files', () => {
    expect(bestFile(video(['144p']))).toBeUndefined();
  });
});
