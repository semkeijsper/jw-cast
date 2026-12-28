export interface SearchPage {
  results: SearchResult[];
  /** HTML that explains why nothing was found */
  messages: { message: string }[];
  insight: { total: { value: number } };
  /** Empty when nothing was found */
  sorts: { label: string; link: string }[];
}

export interface SearchResult {
  subtype: string;
  lank: string;
  title: string;
  image: { url: string };
}
