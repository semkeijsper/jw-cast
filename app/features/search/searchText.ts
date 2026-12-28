export interface VideoLink {
  lank: string;
  /** Code or locale of the language that the link is in */
  language?: string;
}

/** The video that a jw.org link points to, also with other text around the link */
export function parseVideoLink(text: string): VideoLink | null {
  const link = /jw\.org\/.*/.exec(text)?.[0] ?? '';
  const find = (pattern: RegExp) => pattern.exec(link)?.[1];

  const docid = find(/[?&]docid=(\d+)/);
  const lank = find(/[?&](?:lank|item)=([\w-]+)/)
    ?? find(/\/mediaitems\/(?:[\w-]+\/)?([\w-]+)/)
    ?? (docid && `docid-${docid}_1_VIDEO`);
  if (!lank) {
    return null;
  }

  const language = find(/[?&](?:wtlocale|appLanguage)=(\w+)/)
    ?? find(/[?&]locale=([\w-]+)/)
    ?? find(/#([\w-]+)\/mediaitems\//)
    ?? find(/jw\.org\/([\w-]+)\//);
  return { lank, language: language?.replaceAll('-', '_') };
}

export function sortKeyOf(sort: { link: string }): string | null {
  return new URLSearchParams(sort.link.split('?', 2)[1]).get('sort');
}

/** jw.org writes its messages in HTML, with a list of tips */
export function messageText(html: string): string {
  const { body } = new DOMParser().parseFromString(html.replaceAll('<li>', '\n• '), 'text/html');
  return body.textContent.trim();
}
