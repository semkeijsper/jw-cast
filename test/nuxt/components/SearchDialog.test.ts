import type { Language, Video } from '~/common/types';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as searchApi from '~/features/search/searchApi';
import SearchDialog from '~/features/search/SearchDialog.vue';
import { makeVideo } from '../../fixtures';

// Auto-imported api wrappers hit the network
vi.mock('~/features/search/searchApi', () => ({
  fetchToken: vi.fn().mockResolvedValue('jwt-token'),
  fetchSearch: vi.fn(),
}));
const { fetchVideo } = vi.hoisted(() => ({
  fetchVideo: vi.fn<(code: string, lank: string) => Promise<Video | null>>(),
}));
vi.mock('~/common/api', () => ({
  fetchVideo,
  fetchLanguages: async(): Promise<Language[]> => [
    { code: 'O', locale: 'nl', vernacular: 'Nederlands', name: 'Nederlands' },
    { code: 'ASL', locale: 'ase', vernacular: 'American Sign Language', name: 'Amerikaanse Gebarentaal' },
  ],
  fetchTranslations: () => Promise.resolve({}),
}));

afterEach(() => vi.clearAllMocks());

async function openSearch() {
  const wrapper = await mountSuspended(SearchDialog, { route: '/nl' });
  await flushPromises();
  await wrapper.find('button').trigger('click');
  await flushPromises();
  return wrapper;
}

describe('SearchDialog', () => {
  it('fetches the search token lazily when the dialog first opens', async() => {
    await mountSuspended(SearchDialog, { route: '/nl' });
    expect(searchApi.fetchToken).not.toHaveBeenCalled();

    await openSearch();
    expect(searchApi.fetchToken).toHaveBeenCalledOnce();
  });

  it.each([
    ['stays in the site language when the video exists in it', ['O', 'E', 'ASL'], '/nl/pub-a'],
    ['stays there for a video in English', ['E', 'ASL'], '/nl/pub-a'],
    ['goes to the language of the link for any other video', ['ASL'], '/ase/pub-a'],
    ['shows an error when there is no such video', [], '/nl'],
  ])('opens a pasted link: %s', async(_, codes, path) => {
    fetchVideo.mockImplementation(async(code, lank) => (codes.includes(code) ? makeVideo(lank) : null));
    const wrapper = await openSearch();

    wrapper.findComponent({ name: 'VTextField' })
      .vm
      .$emit('update:modelValue', 'https://www.jw.org/finder?wtlocale=ASL&lank=pub-a');
    const alerts = () => document.querySelectorAll('.v-overlay-container .v-alert').length;
    await vi.waitFor(() => expect([useRouter().currentRoute.value.path, alerts()]).toEqual([path, codes.length > 0 ? 0 : 1]), 3000);
    wrapper.unmount();
  });
});
