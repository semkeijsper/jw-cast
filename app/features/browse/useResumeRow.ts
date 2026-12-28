/** The videos that were not finished as a row of the catalog, null when there are none and undefined until it is known */
export function useResumeRow() {
  const languageStore = useLanguageStore();
  const watching = useWatchingStore();
  const lanks = computed(() => watching.list.map(({ lank }) => lank));

  const { data } = useAsyncData(() => `resume/${languageStore.siteCode}/${lanks.value}`, async() => {
    const code = languageStore.siteCode;
    // One that does not come in is left out, because this row is an extra
    return code && Promise.all(lanks.value.map(async lank =>
      (await fetchVideo(code, lank) ?? await fetchVideo('E', lank))).map(video => video.catch(() => null)));
  });

  return computed(() => {
    const media = data.value && data.value.filter(video => !!video);
    return media && (media.length > 0 ? { key: 'resume', name: languageStore.t('btnResume'), media } : null);
  });
}
