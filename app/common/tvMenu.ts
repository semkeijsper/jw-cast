import type { Language } from '~/common/types';
import { mdiSubtitles, mdiVolumeHigh } from '@mdi/js';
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
  /** For another page: the menu closes first, or Back would come past it again */
  leaves?: boolean;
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

const OFF = 'off';

/** The menu items for the subtitles and the audio. `audio` and `subtitles` are the locales in use */
export function languageItems(languages: Language[], audio = '', subtitles = ''): [TvMenuItem, TvMenuItem] {
  const store = useLanguageStore();
  const options = languageOptions(languages, [audio, subtitles, store.siteLanguage, 'en', 'nl']);
  return [
    {
      key: 'subtitles',
      icon: mdiSubtitles,
      title: store.t('lblSubtitles'),
      value: store.tvSubtitlesOff ? OFF : subtitles,
      options: [{ value: OFF, title: store.t('lblOff') }, ...options],
      onSelect: value => {
        store.tvSubtitlesOff = value === OFF;
        if (!store.tvSubtitlesOff) {
          store.subtitleLanguage = value;
        }
      },
    },
    {
      key: 'audio',
      icon: mdiVolumeHigh,
      title: store.t('btnSearchFilterAudio'),
      value: audio,
      options,
      onSelect: value => {
        store.videoLanguage = value;
      },
    },
  ];
}
