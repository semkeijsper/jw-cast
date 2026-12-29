export interface Language {
  /** Watchtower language code e.g. `O` (Dutch) `E` (English) */
  code: string;
  /** ISO locale e.g. `nl`, `en`, `cmn_hans` */
  locale: string;
  /** Language name written in that language */
  vernacular: string;
  /** Language name in the currently-selected UI language */
  name: string;
  /** Its videos are signed, and never have subtitles */
  isSignLanguage?: boolean;
}

export type Translations = { [key: string]: string };

export interface Category {
  key: string;
  name: string;
  media: Video[];
}

export interface Video {
  guid: string;
  /** The same in every language; `videoId` in the URL, `lank` in jw.org's links */
  languageAgnosticNaturalKey: string;
  primaryCategory: string;
  title: string;
  /** Mostly empty */
  description: string;
  durationFormattedHHMM: string;
  files: MediaFile[];
  images: {
    lss: { lg: string };
    /** Missing on a few videos in sign language */
    wss?: { lg: string };
  };
  /** Watchtower codes */
  availableLanguages: string[];
}

export interface MediaFile {
  progressiveDownloadURL: string;
  checksum: string;
  filesize: number;
  label: string;
  mimetype: string;
  /** Missing when the video has no subtitles, and always at 144p */
  subtitles?: { url: string };
}
