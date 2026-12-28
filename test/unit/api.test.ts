import type { MediaFile, Video } from '~/common/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bestFile, downloadableFiles, fetchCategory, fetchVideo } from '~/common/api';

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

describe('requests to jw.org', () => {
  const fetch = vi.fn();
  beforeEach(() => vi.stubGlobal('$fetch', fetch));
  afterEach(() => {
    vi.unstubAllGlobals();
    fetch.mockReset();
  });

  it('gives null for a category that the language does not have', async() => {
    fetch.mockRejectedValue(Object.assign(new Error('not found'), { status: 404 }));
    expect(await fetchCategory('X', 'LatestVideos')).toBeNull();
  });

  it('fails when a category cannot be loaded', async() => {
    fetch.mockRejectedValue(Object.assign(new Error('down'), { status: 503 }));
    await expect(fetchCategory('X', 'LatestVideos')).rejects.toThrow('down');
  });

  it('gives null for an unknown video, whatever is in the address', async() => {
    fetch.mockResolvedValue({ media: [] });
    expect(await fetchVideo('E', 'a/../b?c')).toBeNull();
    expect(fetch.mock.calls[0]![0]).toMatch(/\/media-items\/E\/a%2F\.\.%2Fb%3Fc$/);
  });

  it('asks nothing for a video of the catalog, in that language only', async() => {
    const media = [{ languageAgnosticNaturalKey: 'pub-a' }];
    fetch.mockResolvedValue({ category: { media } });
    await fetchCategory('E', 'LatestVideos');
    fetch.mockClear();

    expect(await fetchVideo('E', 'pub-a')).toBe(media[0]);
    expect(fetch).not.toHaveBeenCalled();

    fetch.mockResolvedValue({ media: [] });
    await fetchVideo('O', 'pub-a');
    expect(fetch).toHaveBeenCalledOnce();
  });
});
