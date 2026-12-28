import type { Language, Translations } from '~/common/types';
import { createPinia, disposePinia, getActivePinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLanguageStore } from '~/common/language';
import { supportedLanguages } from '~/config/languages';
import { uiStrings } from '~/config/uiStrings';
import { setCookie, visit } from '../../visit';

const { fetchLanguages, fetchTranslations } = vi.hoisted(() => ({
  fetchLanguages: vi.fn<(code: string) => Promise<Language[]>>(),
  fetchTranslations: vi.fn<(code: string) => Promise<Translations>>(),
}));
vi.mock('~/common/api', () => ({ fetchLanguages, fetchTranslations }));

const swahili: Language = { code: 'SW', locale: 'sw', vernacular: 'Kiswahili', name: 'Swahili' };

beforeEach(() => {
  setActivePinia(createPinia());
  clearNuxtData();
  setCookie('jw_videoLanguage', '');
  setCookie('jw_subtitleLanguage', '');
  fetchLanguages.mockReset().mockResolvedValue([swahili, ...supportedLanguages]);
  fetchTranslations.mockReset().mockResolvedValue({});
});

// A store of an earlier test would still follow the address
afterEach(() => disposePinia(getActivePinia()!));

describe('the site language', () => {
  it('knows the code of a supported language at once', async() => {
    await visit('/es');
    const store = useLanguageStore();

    expect(store.siteCode).toBe('S');
    expect(fetchLanguages).toHaveBeenCalledExactlyOnceWith('S');
    expect(fetchTranslations).toHaveBeenCalledExactlyOnceWith('S');
  });

  it('looks up the code of any other language, then asks everything in it', async() => {
    await visit('/sw');
    const store = useLanguageStore();
    expect(store.siteCode).toBeUndefined();
    expect(fetchLanguages).toHaveBeenCalledWith('-');

    await vi.waitFor(() => expect(store.siteCode).toBe('SW'));
    await vi.waitFor(() => expect(fetchLanguages.mock.calls).toEqual([['-'], ['SW']]));
    expect(fetchTranslations.mock.calls).toEqual([['SW']]);
    expect(store.isUnknown).toBe(false);
  });

  it('is unknown once the list is in without it', async() => {
    await visit('/xx');
    const store = useLanguageStore();
    expect(store.isUnknown).toBe(false);

    await vi.waitFor(() => expect(store.isUnknown).toBe(true));
    expect(fetchTranslations).not.toHaveBeenCalled();
  });

  it('is not unknown when the list failed', async() => {
    fetchLanguages.mockRejectedValue(new Error('offline'));
    await visit('/xx');
    const store = useLanguageStore();

    await vi.waitFor(() => expect(store.failed).toBe(true));
    expect(store.isUnknown).toBe(false);

    fetchLanguages.mockResolvedValue([...supportedLanguages, { ...swahili, locale: 'xx', code: 'XX' }]);
    store.retry();
    await vi.waitFor(() => expect(store.siteCode).toBe('XX'));
    await vi.waitFor(() => expect(store.failed).toBe(false));
  });

  it('asks for the names and the texts once more after a switch, and only once', async() => {
    await visit('/nl');
    const store = useLanguageStore();
    await vi.waitFor(() => expect(store.findLanguage('sw')).toBeDefined());

    await visit('/es');
    await vi.waitFor(() => expect(store.isLoading).toBe(false));
    expect(fetchLanguages.mock.calls).toEqual([['O'], ['S']]);
    expect(fetchTranslations.mock.calls).toEqual([['O'], ['S']]);
  });

  it('puts Dutch and English at the top of the list', async() => {
    await visit('/es');
    const store = useLanguageStore();

    await vi.waitFor(() => expect(store.findLanguage('sw')).toBeDefined());
    expect(store.languages.slice(0, 3).map(l => l.locale)).toEqual(['nl', 'en', 'sw']);
  });
});

describe('the saved languages', () => {
  it('come from the cookies of the Vue 2 site', async() => {
    setCookie('jw_videoLanguage', 'cmn_hans');
    setCookie('jw_subtitleLanguage', 'es');
    await visit('/nl');
    const store = useLanguageStore();

    expect(store.videoLanguage).toBe('cmn_hans');
    expect(store.subtitleLanguage).toBe('es');
  });

  it('are empty until somebody chooses, and then saved as the Vue 2 site does', async() => {
    await visit('/nl');
    const store = useLanguageStore();
    expect(store.videoLanguage).toBeUndefined();
    expect(document.cookie).not.toMatch(/jw_\w+=\w/);

    store.subtitleLanguage = 'fr';
    await vi.waitFor(() => expect(document.cookie).toContain('jw_subtitleLanguage=fr'));
    expect(document.cookie).not.toMatch(/jw_videoLanguage=\w/);
  });
});

describe('t()', () => {
  it('prefers the text of jw.org', async() => {
    fetchTranslations.mockResolvedValue({ btnPlay: 'FROM_API' });
    await visit('/nl');
    const store = useLanguageStore();

    // Not English for a moment while the Dutch text is on its way
    expect(store.t('btnPlay')).toBe('');
    await vi.waitFor(() => expect(store.t('btnPlay')).toBe('FROM_API'));
  });

  it('has our own text at once', async() => {
    await visit('/nl');
    expect(useLanguageStore().t('retry')).toBe(uiStrings.nl!.retry);
  });

  it('falls back to English, and then to the key', async() => {
    fetchTranslations.mockRejectedValue(new Error('offline'));
    await visit('/nl');
    const store = useLanguageStore();

    await vi.waitFor(() => expect(store.t('btnPlay')).toBe(uiStrings.en!.btnPlay));
    expect(store.t('no-such-key')).toBe('no-such-key');
  });
});
