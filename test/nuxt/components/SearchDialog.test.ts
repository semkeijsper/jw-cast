import type { Language, Video } from '~/common/types';
import type { SearchPage } from '~/features/search/types';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SearchDialog from '~/features/search/SearchDialog.vue';
import { makeVideo } from '../../fixtures';

const { fetchSearch, fetchVideo } = vi.hoisted(() => ({
  fetchSearch: vi.fn<(code: string, q: string, sort: string, offset: number) => Promise<SearchPage>>(),
  fetchVideo: vi.fn<(code: string, lank: string) => Promise<Video | null>>(),
}));
vi.mock('~/features/search/searchApi', () => ({ PAGE_SIZE: 12, fetchSearch }));
vi.mock('~/common/api', () => ({
  fetchVideo,
  fetchLanguages: async(): Promise<Language[]> => [
    { code: 'O', locale: 'nl', vernacular: 'Nederlands', name: 'Nederlands' },
    { code: 'ASL', locale: 'ase', vernacular: 'American Sign Language', name: 'Amerikaanse Gebarentaal' },
  ],
  fetchTranslations: () => Promise.resolve({ searchResultsCountText: '%1$s of %2$s', noSearchResultsText: 'Nothing', MsgNoContent: 'Not available' }),
}));

// The end of the list is always in view, so every page loads at once
vi.stubGlobal('IntersectionObserver', class {
  constructor(private callback: (entries: object[]) => void) {}
  observe(target: Element) {
    if (target.matches('.v-infinite-scroll-intersect')) {
      this.callback([{ isIntersecting: true }]);
    }
  }

  unobserve() {}
  disconnect() {}
});

function page(q: string, offset = 0, size = 12, total = size): SearchPage {
  return {
    results: Array.from({ length: size }, (_, i) => ({
      subtype: 'video', lank: `${q}-${offset + i}`, title: `${q} ${offset + i}`, image: { url: '' },
    })),
    messages: [],
    insight: { total: { value: total } },
    sorts: [
      { label: 'Relevantie', link: '/results/O/videos?sort=rel&q=' },
      { label: 'Nieuwste', link: '/results/O/videos?sort=newest&q=' },
    ],
  };
}
const nothing: SearchPage = { ...page('', 0, 0), sorts: [] };

let wrapper: Awaited<ReturnType<typeof mountSuspended>>;
const dialog = () => document.querySelector('.v-overlay-container')!;
const titles = () => [...dialog().querySelectorAll('.v-card-title')].map(title => title.textContent!.trim());
const type = (text: string | null) => wrapper.findComponent({ name: 'VTextField' }).vm.$emit('update:modelValue', text);
const sortMenu = () => wrapper.findComponent({ name: 'VSelect' });
const button = (name: string) => [...dialog().querySelectorAll('button')].find(b => b.textContent === name);
const wait = (check: () => void) => vi.waitFor(check, 3000);

beforeEach(async() => {
  wrapper = await mountSuspended(SearchDialog, { route: '/nl' });
  await flushPromises();
  await wrapper.find('button').trigger('click');
  await flushPromises();
});
afterEach(() => {
  wrapper.unmount();
  vi.resetAllMocks();
});

describe('searching', () => {
  it('adds page after page, without categories and repeated videos', async() => {
    fetchSearch.mockImplementation(async(_, q, __, offset) => {
      const answer = offset === 0 ? page(q, 0, 12, 15) : page(q, 11, 4, 15);
      for (const result of answer.results.filter(r => r.lank === 'song-1')) {
        result.subtype = 'videoCategory';
      }
      return answer;
    });
    type('song');
    await wait(() => expect(titles()).toHaveLength(14));
    expect(titles()).not.toContain('song 1');
    expect(dialog().textContent).toContain('14 of 15');
    expect(fetchSearch.mock.calls).toEqual([['O', 'song', 'rel', 0], ['O', 'song', 'rel', 12]]);
  });

  it('keeps the list when a page fails, and tries that page again', async() => {
    fetchSearch.mockResolvedValueOnce(page('song', 0)).mockRejectedValueOnce(new Error('offline'));
    type('song');
    await wait(() => expect(button('Opnieuw proberen')).toBeDefined());
    expect(titles()).toHaveLength(12);

    fetchSearch.mockResolvedValueOnce(page('song', 12, 1));
    button('Opnieuw proberen')!.click();
    await wait(() => expect(titles()).toHaveLength(13));
    expect(fetchSearch).toHaveBeenLastCalledWith('O', 'song', 'rel', 12);
  });

  it('shows no late answer after the field is cleared or changed', async() => {
    const slow = Promise.withResolvers<SearchPage>();
    fetchSearch.mockReturnValueOnce(slow.promise);
    type('slow');
    await wait(() => expect(fetchSearch).toHaveBeenCalledOnce());
    type(null);
    await flushPromises();

    fetchSearch.mockResolvedValueOnce(page('fast', 0, 1));
    type('fast');
    await wait(() => expect(titles()).toEqual(['fast 0']));
    slow.resolve(page('slow', 0, 1));
    await flushPromises();
    expect(titles()).toEqual(['fast 0']);
  });

  it('sorts from the first page, with the menu that jw.org sends', async() => {
    fetchSearch.mockImplementation(async(_, q, sort) => page(`${q} ${sort}`, 0, 1));
    expect(sortMenu().exists()).toBe(false);
    type('song');
    await wait(() => expect(titles()).toEqual(['song rel 0']));
    expect(sortMenu().text()).toContain('Relevantie');

    sortMenu().vm.$emit('update:modelValue', 'newest');
    await wait(() => expect(titles()).toEqual(['song newest 0']));
    expect(sortMenu().text()).toContain('Nieuwste');

    type(null);
    await wait(() => expect(sortMenu().exists()).toBe(false));
    fetchSearch.mockClear().mockReturnValue(new Promise(() => {}));
    type('other');
    await wait(() => expect(fetchSearch).toHaveBeenCalled());
    expect(sortMenu().exists()).toBe(false);
  });

  it('gives the first result the focus after Enter on a TV, however late it comes', async() => {
    await wrapper.setProps({ tv: true });
    let answer!: (page: SearchPage) => void;
    fetchSearch.mockReturnValue(new Promise(resolve => {
      answer = resolve;
    }));
    type('song');
    await flushPromises();
    await wrapper.findComponent({ name: 'VTextField' }).find('input').trigger('keydown', { key: 'Enter' });
    // Without the wait for more typing
    await vi.waitFor(() => expect(fetchSearch).toHaveBeenCalledOnce(), 200);
    expect(document.activeElement!.matches('.v-infinite-scroll')).toBe(true);
    answer(page('song', 0, 2));
    await wait(() => expect(document.activeElement!.textContent).toBe('song 0'));
    expect(sortMenu().exists()).toBe(false);
  });

  it('shows the messages of jw.org as text when nothing is found', async() => {
    fetchSearch.mockResolvedValue({
      ...nothing,
      messages: [{ message: 'No&nbsp;results.' }, { message: '<p > Tips: </p> <ul> <li>One. </li> <li>Two. </li></ul>' }],
    });
    type('zzz');
    await wait(() => expect(dialog().textContent).toMatch(/No\u00A0results\.\nTips:\s+• One\.\s+• Two\./));
    expect(sortMenu().exists()).toBe(false);
  });

  it('says so too when only categories match', async() => {
    const answer = page('song', 0, 1);
    answer.results[0]!.subtype = 'videoCategory';
    fetchSearch.mockResolvedValue(answer);
    type('song');
    await wait(() => expect(dialog().textContent).toContain('Nothing'));
  });
});

describe('a pasted link', () => {
  const link = 'https://www.jw.org/finder?wtlocale=ASL&lank=pub-a';
  const path = () => useRouter().currentRoute.value.path;

  it.each([
    ['stays in the site language when the video exists in it', ['O', 'E', 'ASL'], '/nl/pub-a'],
    ['stays there for a video in English', ['E', 'ASL'], '/nl/pub-a'],
    ['goes to the language of the link for any other video', ['ASL'], '/ase/pub-a'],
  ])('%s', async(_, codes, expected) => {
    fetchVideo.mockImplementation(async(code, lank) => (codes.includes(code) ? makeVideo(lank) : null));
    type(link);
    await wait(() => expect(path()).toBe(expected));
    expect(fetchSearch).not.toHaveBeenCalled();
  });

  it('says that there is no such video', async() => {
    fetchVideo.mockResolvedValue(null);
    type(link);
    await wait(() => expect(dialog().textContent).toContain('Not available'));
    expect(path()).toBe('/nl');
  });

  it('can be tried again when jw.org does not answer', async() => {
    fetchVideo.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(makeVideo('pub-a'));
    type(link);
    await wait(() => expect(button('Opnieuw proberen')).toBeDefined());
    button('Opnieuw proberen')!.click();
    await wait(() => expect(path()).toBe('/nl/pub-a'));
  });

  it('opens nothing after the field is cleared', async() => {
    const slow = Promise.withResolvers<Video | null>();
    fetchVideo.mockReturnValue(slow.promise);
    type(link);
    await wait(() => expect(fetchVideo).toHaveBeenCalled());
    type(null);
    await new Promise(resolve => setTimeout(resolve, 10));
    slow.resolve(makeVideo('pub-a'));
    await flushPromises();
    expect(path()).toBe('/nl');
  });
});
