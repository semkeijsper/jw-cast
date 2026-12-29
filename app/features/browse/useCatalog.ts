interface Row {
  name: string;
  limit?: number;
}

const mainRows: Row[] = [
  { name: 'LatestVideos' },
  { name: 'StudioMonthlyPrograms', limit: 12 },
  { name: 'StudioTalks', limit: 9 },
  { name: 'StudioNewsReports', limit: 9 },
];

/** What a TV shows below those, for somebody who browses instead of searches */
export const tvRows: Row[] = [
  'VODPgmEvtMorningWorship',
  'DramasGoodNews',
  'VODMoviesBibleTimes',
  'VODMoviesModernDay',
  'VODOriginalSongs',
  'SeriesBJFLessons',
  'VODIntExpTransformations',
  'SeriesIronSharpens',
  'TeenWhatPeersSay',
  'FamilyChallenges',
  'VODBibleCreation',
  'VODOrgHistory',
].map(name => ({ name, limit: 20 }));

/**
 * The categories on the page, without those that jw.org lacks in the site
 * language. They come in together, so that no row pushes down a card that
 * somebody is about to click.
 */
export function useCatalog(rows = mainRows) {
  const languageStore = useLanguageStore();
  // Null is a category that the language lacks, undefined one that failed
  const { data, status, refresh } = useAsyncData(() => `catalog/${rows[0]!.name}/${languageStore.siteCode}`, async() => {
    const code = languageStore.siteCode;
    return Promise.all((code ? rows : []).map(({ name, limit }) =>
      fetchCategory(code!, name, limit).catch(() => undefined)));
  });

  const isIncomplete = computed(() => !!data.value?.includes(undefined));
  return {
    categories: computed(() => data.value?.filter(category => !!category) ?? []),
    isEmpty: computed(() => !!data.value?.length && data.value.every(category => category === null)),
    isLoading: computed(() => status.value === 'pending' || (!languageStore.siteCode && languageStore.isLoading)),
    failed: computed(() => languageStore.failed || isIncomplete.value),
    retry() {
      languageStore.retry();
      if (isIncomplete.value) {
        refresh();
      }
    },
  };
}
