import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useUiStore } from '~/common/ui';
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
    await mountSuspended(SearchDialog);
    const ui = useUiStore();

    expect(searchApi.fetchToken).not.toHaveBeenCalled();

    ui.setSearchDialog(true);
    await flushPromises();

    expect(searchApi.fetchToken).toHaveBeenCalledOnce();
  });
});
