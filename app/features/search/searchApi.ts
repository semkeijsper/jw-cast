import type { SearchResponse } from '~/features/search/types';

const SEARCH_URL = 'https://b.jw-cdn.org/apis/search/results';
const TOKEN_URL = 'https://b.jw-cdn.org/tokens/jworg.jwt';

export function fetchSearch(
  code: string,
  query: string,
  options: { sort: string; offset: number; limit: number },
  jwt: string,
): Promise<SearchResponse> {
  const url = `${SEARCH_URL}/${code}/videos?sort=${options.sort}&offset=${options.offset}&limit=${options.limit}&q=${encodeURIComponent(query)}`;
  return $fetch<SearchResponse>(url, { headers: { Authorization: `Bearer ${jwt}` } });
}

export function fetchToken(): Promise<string> {
  return $fetch<string>(TOKEN_URL, { responseType: 'text' });
}
