// What jw.org calls a language that browsers know by another name
const jwNames: Record<string, string> = { zh: 'cmn_hans', fil: 'tl', nb: 'no', nn: 'no' };

/**
 * The language for a visit to the root address: that of the link, because the
 * Vue 2 site has its languages at `/#/nl`, or else that of the browser.
 */
export function startLanguage(hash: string, browserLanguage: string): string {
  const linked = /^#\/?(\w+)/.exec(hash)?.[1];
  if (linked) {
    return linked;
  }
  if (/^zh-(?:hant|tw|hk|mo)/i.test(browserLanguage)) {
    return 'cmn_hant';
  }
  const language = browserLanguage.split('-', 1)[0]!.toLowerCase();
  return jwNames[language] ?? language;
}
