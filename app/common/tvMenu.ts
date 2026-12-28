import type { Language } from '~/common/types';
import { languageLabel } from '~/common/languageLabel';

export interface TvMenuOption {
  value: string;
  title: string;
}

export interface TvMenuItem {
  key: string;
  icon: string;
  title: string;
  /** Of the option that is chosen now */
  value?: string;
  /** Without these, the item does something at once */
  options?: TvMenuOption[];
  onSelect: (value: string) => void;
}

/** All languages, with the ones in `first` at the top */
export function languageOptions(languages: Language[], first: string[]): TvMenuOption[] {
  const top = [...new Set(first)].flatMap(locale => languages.find(language => language.locale === locale) ?? []);
  return [...new Set([...top, ...languages])]
    .map(language => ({ value: language.locale, title: languageLabel(language) }));
}

/** The closest title with another first letter, or else the last one in that direction */
export function nextInitial(titles: string[], from: number, direction: number): number {
  let index = from;
  while (titles[index + direction]) {
    index += direction;
    if (titles[index]![0] !== titles[from]![0]) {
      break;
    }
  }
  return index;
}
