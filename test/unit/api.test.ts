import type { MediaFile, Video } from '~/common/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { downloadableFiles, fetchCategory, fetchVideo } from '~/common/api';

it.each([
  ['the best file first, without 144p', ['r144P', 'r480P', 'r1080P'], ['r1080P', 'r480P']],
  ['no copy with subtitles in the picture', ['r720P', 's-SWB_r720P', 'r480P', 's-Vad_r480P'], ['r480P', 'r720P']],
  ['such a copy when there is nothing else', ['s-SWB_r480P', 's-SWB_r720P'], ['s-SWB_r720P', 's-SWB_r480P']],
])('lists %s', (_, names, listed) => {
  const files = names.map(name => ({ label: `${name.match(/\d+/)}p`, progressiveDownloadURL: `jwb_E_${name}.mp4` } as MediaFile));
  expect(downloadableFiles({ files } as Video).map(file => file.progressiveDownloadURL))
    .toEqual(listed.map(name => `jwb_E_${name}.mp4`));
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
