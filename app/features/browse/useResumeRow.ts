import type { Category } from '~/common/types';

// The rest of the page waits for this row
const MAX_WAIT = 3000;

/** The videos that were not finished, as a row of the catalog. One that fails or takes long is left out until a retry */
export function useResumeRow() {
  const languageStore = useLanguageStore();
  const watching = useWatchingStore();
  const lanks = computed(() => watching.list.map(({ lank }) => lank));

  // Null is a video that does not exist, undefined one that failed
  const { data, refresh } = useAsyncData(() => `resume/${languageStore.siteCode}/${lanks.value}`, async() => {
    const code = languageStore.siteCode;
    if (!code) {
      return undefined;
    }
    const late = new Promise<undefined>(resolve => setTimeout(() => resolve(undefined), MAX_WAIT));
    const find = async(lank: string) => await fetchVideo(code, lank) ?? await fetchVideo('E', lank);
    return Promise.all(lanks.value.map(lank => Promise.race([find(lank).catch(() => undefined), late])));
  });

  return {
    /** Null when there is nothing to resume, undefined until that is known */
    row: computed<Category | null | undefined>(() => {
      const media = data.value?.filter(video => !!video);
      return media && (media.length > 0 ? { key: 'resume', name: languageStore.t('btnResume'), media } : null);
    }),
    retry() {
      if (data.value?.includes(undefined)) {
        refresh();
      }
    },
  };
}
