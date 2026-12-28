export interface Language {
  /** Watchtower language code e.g. `O` (Dutch) `E` (English) */
  code: string;
  /** ISO locale e.g. `nl`, `en`, `cmn_hans` */
  locale: string;
  /** Language name written in that language */
  vernacular: string;
  /** Language name in the currently-selected UI language */
  name: string;
}

export type Translations = { [key: string]: string };

export interface SubtitleCue {
  start: number;
  end: number;
  text: string;
}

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

export interface WhatsAppChannel {
  link: string;
  ctaLabel: string;
  description: string;
  buttonLabel: string;
}

export interface TutorialStep {
  /** One of `@mdi/js` */
  icon: string;
  title: string;
  body: string;
}
