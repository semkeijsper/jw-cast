import type { Language } from '~/common/types';

// The languages the site is translated into. With their codes known here, the
// catalog does not wait for jw.org's list of 1,100 languages
export const supportedLanguages: Language[] = [
  ['nl', 'O', 'Nederlands'],
  ['en', 'E', 'English'],
  ['es', 'S', 'español'],
  ['pt', 'T', 'Português (Brasil)'],
  ['fr', 'F', 'Français'],
  ['de', 'X', 'Deutsch'],
  ['it', 'I', 'Italiano'],
  ['ja', 'J', '日本語'],
  ['ko', 'KO', '한국어'],
  ['ru', 'U', 'русский'],
  ['pl', 'P', 'polski'],
  ['tl', 'TG', 'Tagalog'],
  ['cmn_hans', 'CHS', '中文简体（普通话）'],
  ['da', 'D', 'Dansk'],
  ['fi', 'FI', 'suomi'],
].map(([locale, code, name]) => ({ locale: locale!, code: code!, name: name!, vernacular: name! }));
