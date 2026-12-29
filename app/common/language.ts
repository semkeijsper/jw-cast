import type { Language, Translations } from '~/common/types';
import type { TextKey } from '~/config/locales';
import { locales } from '~/config/locales';

const pinned = ['en', 'nl'];

// With their codes known here, the catalog does not wait for jw.org's list of
// 1,100 languages
export const supportedLanguages: Language[] = Object.entries(locales)
  .map(([locale, { code, name }]) => ({ locale, code, name, vernacular: name }));

export const useLanguageStore = defineStore('language', () => {
  const route = useRoute();
  const siteLanguage = computed(() => String(route.params.language));

  // The last list that came in, so that a failed request takes no language away
  const languages = shallowRef(supportedLanguages);
  const siteCode = computed(() => findLanguage(siteLanguage.value)?.code);

  // The names are written in the site language. The code of a language the site
  // is not translated into has to be looked up first, in the list called `-`
  const list = useAsyncData(
    () => `languages/${siteCode.value ?? '-'}`,
    () => fetchLanguages(siteCode.value ?? '-'),
  );
  watch(list.data, all => {
    if (all) {
      languages.value = all.toSorted((a, b) => pinned.indexOf(b.locale) - pinned.indexOf(a.locale));
    }
  }, { flush: 'sync' });
  const isUnknown = computed(() => list.status.value === 'success' && !siteCode.value);

  const texts = useAsyncData(
    () => `translations/${siteCode.value}`,
    async(): Promise<Translations> => (siteCode.value ? fetchTranslations(siteCode.value) : {}),
    { default: (): Translations => ({}) },
  );

  const isLoading = computed(() => list.status.value === 'pending');
  const failed = computed(() => !!(list.error.value ?? texts.error.value));
  function retry() {
    for (const request of [list, texts]) {
      if (request.error.value) {
        request.refresh();
      }
    }
  }

  // The Vue 2 site's own cookies, so that its visitors keep their choice. Empty
  // until somebody chooses
  const cookie = { maxAge: 365 * 24 * 60 * 60, refresh: true };
  const videoLanguage = useCookie<string | undefined>('jw_videoLanguage', cookie);
  const subtitleLanguage = useCookie<string | undefined>('jw_subtitleLanguage', cookie);
  // TV mode has a switch of its own, because Plyr keeps the one of the normal mode
  const tvSubtitlesOff = useCookie<boolean | undefined>('jw_tvSubtitlesOff', cookie);
  // Safari drops a cookie a week after it was written, so each visit writes them again
  triggerRef(videoLanguage);
  triggerRef(subtitleLanguage);
  triggerRef(tvSubtitlesOff);
  const preferredAudio = computed(() =>
    videoLanguage.value ?? (findLanguage(siteLanguage.value)?.isSignLanguage ? siteLanguage.value : 'en'));
  const preferredSubtitles = computed(() => subtitleLanguage.value ?? siteLanguage.value);

  function findLanguage(locale: string) {
    return languages.value.find(l => l.locale === locale);
  }

  /** Our text, or else jw.org's, or else English. Empty while jw.org's may still come */
  function t(key: TextKey): string {
    return plainText(locales[siteLanguage.value]?.[key]
      ?? texts.data.value[key]
      ?? (texts.status.value === 'pending' ? '' : locales.en[key]));
  }

  return {
    siteLanguage,
    siteCode,
    isUnknown,
    languages,
    isLoading,
    failed,
    retry,
    videoLanguage,
    subtitleLanguage,
    preferredAudio,
    preferredSubtitles,
    tvSubtitlesOff,
    findLanguage,
    t,
  };
});
