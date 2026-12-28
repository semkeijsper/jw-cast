import type { SearchPage } from '~/features/search/types';

export const PAGE_SIZE = 12;

/** One page of results. The browser keeps the token for half an hour, so asking for it costs nothing */
export async function fetchSearch(code: string, q: string, sort: string, offset: number): Promise<SearchPage> {
  const token = await $fetch<string>('https://b.jw-cdn.org/tokens/jworg.jwt', { responseType: 'text' });
  return $fetch<SearchPage>(`https://b.jw-cdn.org/apis/search/results/${code}/videos`, {
    query: { q, sort, offset, limit: PAGE_SIZE },
    headers: { Authorization: `Bearer ${token}` },
  });
}
