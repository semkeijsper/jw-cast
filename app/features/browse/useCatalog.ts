const rows = [
  { name: 'LatestVideos' },
  { name: 'StudioMonthlyPrograms', limit: 12 },
  { name: 'StudioTalks', limit: 9 },
  { name: 'StudioNewsReports', limit: 9 },
];

/** The categories on the page, without those that jw.org lacks in the site language */
export function useCatalog() {
  const languageStore = useLanguageStore();
  return useAsyncData(() => `catalog/${languageStore.siteCode}`, async() => {
    const code = languageStore.siteCode;
    if (!code) {
      return null;
    }
    const categories = await Promise.all(rows.map(({ name, limit }) => fetchCategory(code, name, limit)));
    return categories.filter(category => category !== null);
  });
}
