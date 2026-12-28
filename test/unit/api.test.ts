import type { MediaFile, Video } from '~/common/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { downloadableFiles, fetchCategory, fetchVideo } from '~/common/api';

it('lists the best file first, and leaves out 144p', () => {
  const files = ['144p', '480p', '1080p'].map(label => ({ label } as MediaFile));
  expect(downloadableFiles({ files } as Video).map(file => file.label)).toEqual(['1080p', '480p']);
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
