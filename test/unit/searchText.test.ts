import { describe, expect, it } from 'vitest';
import { parseVideoLink, sortKeyOf } from '~/features/search/searchText';

describe('parseVideoLink', () => {
  it.each([
    ['https://www.jw.org/finder?srcid=jwlshare&wtlocale=E&lank=pub-jwb_202007_1_VIDEO', 'pub-jwb_202007_1_VIDEO', 'E'],
    ['https://www.jw.org/finder?lank=pub-ebtv_1_VIDEO', 'pub-ebtv_1_VIDEO', undefined],
    ['https://www.jw.org/finder?locale=en&lank=docid-502200092_1_VIDEO', 'docid-502200092_1_VIDEO', 'en'],
    ['https://www.jw.org/finder?wtlocale=O&docid=1112024073&srcid=share', 'docid-1112024073_1_VIDEO', 'O'],
    ['https://www.jw.org/en/library/videos/?item=pub-ebtv_1_VIDEO&appLanguage=E', 'pub-ebtv_1_VIDEO', 'E'],
    ['https://www.jw.org/open?docid=1011214&item=pub-sjjm_562_VIDEO&wtlocale=O&appLanguage=O', 'pub-sjjm_562_VIDEO', 'O'],
    ['https://www.jw.org/cmn-hans/图书馆/视频/?item=pub-ebtv_1_VIDEO', 'pub-ebtv_1_VIDEO', 'cmn_hans'],
    ['https://www.jw.org/en/library/videos/#nl/mediaitems/LatestVideos/pub-jwbcov_202301_1_VIDEO', 'pub-jwbcov_202301_1_VIDEO', 'nl'],
    ['https://www.jw.org/en/library/videos/#fr-x-acd/mediaitems/pub-ebtv_1_VIDEO', 'pub-ebtv_1_VIDEO', 'fr_x_acd'],
    ['Look at this: jw.org/finder?lank=pub-ebtv_1_VIDEO&wtlocale=E', 'pub-ebtv_1_VIDEO', 'E'],
  ])('reads %s', (text, lank, language) => {
    expect(parseVideoLink(text)).toEqual({ lank, language });
  });

  it.each([
    'kingdom song',
    'https://www.jw.org/nl/bibliotheek/videos/ebtv/is-het-universum-geschapen/',
    'https://example.org/?item=pub-ebtv_1_VIDEO',
  ])('leaves %s to the search', text => {
    expect(parseVideoLink(text)).toBeNull();
  });
});

describe('sortKeyOf', () => {
  it('reads the key from the link', () => {
    expect(sortKeyOf({ link: '/results/O/videos?sort=newest&q=' })).toBe('newest');
  });
});
