import type { Translations } from '~/common/types';
import { supportedLanguages } from '~/config/languages';
import { uiStrings } from '~/config/uiStrings';

const pinned = ['en', 'nl'];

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
  // Safari drops a cookie a week after it was written, so each visit writes them again
  triggerRef(videoLanguage);
  triggerRef(subtitleLanguage);

  function findLanguage(locale: string) {
    return languages.value.find(l => l.locale === locale);
  }

  /** jw.org's text, or else ours, or else English. Empty while jw.org's may still come */
  function t(key: string): string {
    return texts.data.value[key]
      ?? uiStrings[siteLanguage.value]?.[key]
      ?? (texts.status.value === 'pending' ? '' : uiStrings.en![key] ?? key);
  }

  return {
    siteLanguage,
    siteCode,
    isUnknown,
    languages,
    translations: texts.data,
    isLoading,
    failed,
    retry,
    videoLanguage,
    subtitleLanguage,
    findLanguage,
    t,
  };
});
