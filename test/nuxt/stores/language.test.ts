import type { Language, Translations } from '~/common/types';
import { createPinia, disposePinia, getActivePinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { supportedLanguages, useLanguageStore } from '~/common/language';
import { locales } from '~/config/locales';
import { setCookie, visit } from '../../visit';

const { fetchLanguages, fetchTranslations } = vi.hoisted(() => ({
  fetchLanguages: vi.fn<(code: string) => Promise<Language[]>>(),
  fetchTranslations: vi.fn<(code: string) => Promise<Translations>>(),
}));
vi.mock('~/common/api', () => ({ fetchLanguages, fetchTranslations }));

const swahili: Language = { code: 'SW', locale: 'sw', vernacular: 'Kiswahili', name: 'Swahili' };
const signLanguage: Language = {
  code: 'ASL',
  locale: 'ase',
  vernacular: 'American Sign Language',
  name: 'American Sign Language',
  isSignLanguage: true,
};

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

  it('start with English audio, or with the signed videos on the page of a sign language', async() => {
    fetchLanguages.mockResolvedValue([signLanguage, ...supportedLanguages]);
    await visit('/nl');
    const store = useLanguageStore();
    expect(store.preferredAudio).toBe('en');

    await visit('/ase');
    await vi.waitFor(() => expect(store.siteCode).toBe('ASL'));
    expect(store.preferredAudio).toBe('ase');
    store.videoLanguage = 'es';
    expect(store.preferredAudio).toBe('es');
  });
});

describe('t()', () => {
  it('has the text of jw.org, unless we have our own', async() => {
    fetchTranslations.mockResolvedValue({ btnPlay: 'FROM_API', lnkHelpView: 'FROM_API' });
    await visit('/nl');
    const store = useLanguageStore();

    // Not English for a moment while the Dutch text is on its way
    expect(store.t('btnPlay')).toBe('');
    await vi.waitFor(() => expect(store.t('btnPlay')).toBe('FROM_API'));
    expect(store.t('lnkHelpView')).toBe('Handleiding');
  });

  it('shows no HTML, which some texts of jw.org have', async() => {
    fetchTranslations.mockResolvedValue({ lblCast: '<EM>Cast</EM>', lblNowPlaying: 'En cours&nbsp;' });
    await visit('/sq');
    fetchLanguages.mockResolvedValue([{ ...swahili, locale: 'sq', code: 'AL' }]);
    const store = useLanguageStore();

    await vi.waitFor(() => expect(store.t('lblCast')).toBe('Cast'));
    expect(store.t('lblNowPlaying')).toBe('En cours');
  });

  it('has our own text at once', async() => {
    await visit('/nl');
    expect(useLanguageStore().t('retry')).toBe(locales.nl!.retry);
  });

  it('falls back to English', async() => {
    fetchTranslations.mockRejectedValue(new Error('offline'));
    await visit('/nl');
    const store = useLanguageStore();

    await vi.waitFor(() => expect(store.t('btnPlay')).toBe(locales.en.btnPlay));
  });
});
