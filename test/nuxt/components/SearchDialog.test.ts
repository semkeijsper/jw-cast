import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as searchApi from '~/features/search/searchApi';
import SearchDialog from '~/features/search/SearchDialog.vue';

// Auto-imported api wrappers hit the network
vi.mock('~/features/search/searchApi', () => ({
  fetchToken: vi.fn().mockResolvedValue('jwt-token'),
  fetchSearch: vi.fn(),
}));

afterEach(() => vi.clearAllMocks());

describe('SearchDialog', () => {
  it('fetches the search token lazily when the dialog first opens', async() => {
    const wrapper = await mountSuspended(SearchDialog);
    expect(searchApi.fetchToken).not.toHaveBeenCalled();

    await wrapper.find('button').trigger('click');
    await flushPromises();

    expect(searchApi.fetchToken).toHaveBeenCalledOnce();
  });
});
