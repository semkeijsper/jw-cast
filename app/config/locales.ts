// nuxt.config loads this file too, so it cannot import from `~`

/**
 * The texts of jw.org that the app uses, in English: for when they cannot be loaded.
 * Its `hdg…` and `ttl…` keys are headings of its own pages, which can mean
 * something else in another language, so check all languages before using one
 */
const jwTexts = {
  MsgNoContent: 'This content is not available in the selected language.',
  btnClose: 'Close',
  btnDisableFullScreen: 'Exit Full Screen',
  btnDisableSubtitles: 'Disable subtitles',
  btnDownload: 'Download',
  btnEnableFullScreen: 'Full Screen',
  btnEnableSubtitles: 'Enable subtitles',
  btnMute: 'Mute',
  btnNext: 'Next',
  btnPause: 'Pause',
  btnPlay: 'Play',
  btnPlayFromBeginning: 'Play From Beginning',
  btnPrevious: 'Previous',
  btnResume: 'Resume',
  btnSearchFilterAudio: 'Audio',
  btnSkipBack: 'Back 5 seconds',
  btnSkipForward: 'Forward 15 seconds',
  btnUnmute: 'Unmute',
  hdgVideos: 'Videos',
  hdrComingUpNext: 'Coming Up Next',
  lblCast: 'Cast',
  lblDisconnectCast: 'Disconnect Cast',
  lblNowPlaying: 'Now Playing',
  lblOff: 'Off',
  lblPlaybackRateNormal: 'Normal',
  lblProgressBar: 'Progress bar',
  lblQuality: 'Quality',
  lblSettings: 'Settings',
  lblSpeed: 'Speed',
  lblSubtitles: 'Subtitles',
  lblVolumeLevel: 'Volume level',
  lnkHelpView: 'Help',
  lnkHome: 'JW.ORG',
  lnkLanguage: 'Language',
  lnkSearch: 'Search',
  msgGeneralErrorDialogBody: 'Please try again later',
  noSearchResultsText: 'Sorry, no results. Please check your spelling or enter different search words.',
  searchResultsCountText: 'Showing %1$s of %2$s',
};

/** What jw.org has no text for */
interface OwnTexts {
  /** Of the page, in search results and link previews. Without `&`, `<` or `"` */
  title: string;
  description: string;
  searchPlaceholder: string;
  loadFailed: string;
  retry: string;
  transcript: string;
  copy: string;
  tvMode: string;
  leaveTvMode: string;
}

export type TextKey = keyof typeof jwTexts | keyof OwnTexts;

interface Locale extends OwnTexts, Partial<typeof jwTexts> {
  /** What jw.org calls the language */
  code: string;
  name: string;
}

/**
 * The languages the site is translated into. Each gets a page of its own for
 * search engines. Together they cover about 96% of the visitors; the largest one
 * missing is Hebrew, which needs a right-to-left layout
 */
export const locales: { [locale: string]: Locale; en: Locale & typeof jwTexts } = {
  nl: {
    code: 'O',
    name: 'Nederlands',
    title: 'JW Cast - jw.org-video\'s met ondertiteling in elke taal',
    description: 'Bekijk jw.org-video\'s en cast ze naar je tv met ondertiteling in elke taal, of download de video- en ondertitelbestanden voor een speler zoals VLC.',
    searchPlaceholder: 'Zoek of plak jw.org link...',
    loadFailed: 'Laden is mislukt.',
    retry: 'Opnieuw proberen',
    transcript: 'Transcript',
    copy: 'Kopiëren',
    tvMode: 'Tv-modus',
    leaveTvMode: 'Tv-modus verlaten',
    lnkHelpView: 'Handleiding',
  },
  en: {
    ...jwTexts,
    code: 'E',
    name: 'English',
    title: 'JW Cast - jw.org videos with subtitles in any language',
    description: 'Watch jw.org videos and cast them to your TV with subtitles in any language, or download the video and subtitle files for a player such as VLC.',
    searchPlaceholder: 'Search or paste jw.org link...',
    loadFailed: 'Loading failed.',
    retry: 'Retry',
    transcript: 'Transcript',
    copy: 'Copy',
    tvMode: 'TV mode',
    leaveTvMode: 'Leave TV mode',
    lnkHelpView: 'Guide',
  },
  es: {
    code: 'S',
    name: 'español',
    title: 'JW Cast: videos de jw.org con subtítulos en cualquier idioma',
    description: 'Mira videos de jw.org y transmítelos a tu televisor con subtítulos en cualquier idioma, o descarga los archivos de video y de subtítulos para VLC.',
    searchPlaceholder: 'Busca o pega un enlace de jw.org...',
    loadFailed: 'Error al cargar.',
    retry: 'Reintentar',
    transcript: 'Transcripción',
    copy: 'Copiar',
    tvMode: 'Modo TV',
    leaveTvMode: 'Salir del modo TV',
  },
  pt: {
    code: 'T',
    name: 'Português (Brasil)',
    title: 'JW Cast - vídeos do jw.org com legendas em qualquer idioma',
    description: 'Assista aos vídeos do jw.org e transmita para a sua TV com legendas em qualquer idioma, ou baixe os arquivos de vídeo e de legenda para usar no VLC.',
    searchPlaceholder: 'Pesquise ou cole um link do jw.org...',
    loadFailed: 'Falha ao carregar.',
    retry: 'Tentar de novo',
    transcript: 'Transcrição',
    copy: 'Copiar',
    tvMode: 'Modo TV',
    leaveTvMode: 'Sair do modo TV',
  },
  fr: {
    code: 'F',
    name: 'Français',
    title: 'JW Cast - vidéos jw.org avec des sous-titres dans toutes les langues',
    description: 'Regardez les vidéos jw.org et diffusez-les sur votre téléviseur avec des sous-titres dans n\'importe quelle langue, ou téléchargez les fichiers vidéo et de sous-titres pour VLC.',
    searchPlaceholder: 'Recherchez ou collez un lien jw.org...',
    loadFailed: 'Échec du chargement.',
    retry: 'Réessayer',
    transcript: 'Transcription',
    copy: 'Copier',
    tvMode: 'Mode TV',
    leaveTvMode: 'Quitter le mode TV',
  },
  de: {
    code: 'X',
    name: 'Deutsch',
    title: 'JW Cast - jw.org-Videos mit Untertiteln in jeder Sprache',
    description: 'jw.org-Videos ansehen und mit Untertiteln in jeder Sprache auf den Fernseher streamen, oder Video- und Untertiteldateien für einen Player wie VLC herunterladen.',
    searchPlaceholder: 'Suchen oder jw.org-Link einfügen...',
    loadFailed: 'Laden fehlgeschlagen.',
    retry: 'Erneut versuchen',
    transcript: 'Transkript',
    copy: 'Kopieren',
    tvMode: 'TV-Modus',
    leaveTvMode: 'TV-Modus verlassen',
  },
  it: {
    code: 'I',
    name: 'Italiano',
    title: 'JW Cast - video di jw.org con sottotitoli in qualsiasi lingua',
    description: 'Guarda i video di jw.org e trasmettili alla TV con sottotitoli in qualsiasi lingua, oppure scarica i file video e dei sottotitoli per un player come VLC.',
    searchPlaceholder: 'Cerca o incolla un link di jw.org...',
    loadFailed: 'Caricamento non riuscito.',
    retry: 'Riprova',
    transcript: 'Trascrizione',
    copy: 'Copia',
    tvMode: 'Modalità TV',
    leaveTvMode: 'Esci dalla modalità TV',
  },
  ja: {
    code: 'J',
    name: '日本語',
    title: 'JW Cast - jw.org の動画をあらゆる言語の字幕で',
    description: 'jw.org の動画を好きな言語の字幕付きでテレビにキャストできます。動画ファイルと字幕ファイルをダウンロードして VLC などで再生することもできます。',
    searchPlaceholder: '検索、または jw.org のリンクを貼り付け...',
    loadFailed: '読み込みに失敗しました。',
    retry: '再試行',
    transcript: 'トランスクリプト',
    copy: 'コピー',
    tvMode: 'テレビモード',
    leaveTvMode: 'テレビモードを終了',
  },
  ko: {
    code: 'KO',
    name: '한국어',
    title: 'JW Cast - 모든 언어의 자막으로 보는 jw.org 동영상',
    description: 'jw.org 동영상을 원하는 언어의 자막과 함께 TV로 캐스트하거나, 동영상과 자막 파일을 내려받아 VLC 같은 재생기에서 볼 수 있습니다.',
    searchPlaceholder: '검색하거나 jw.org 링크를 붙여넣으세요...',
    loadFailed: '불러오기에 실패했습니다.',
    retry: '다시 시도',
    transcript: '대본',
    copy: '복사',
    tvMode: 'TV 모드',
    leaveTvMode: 'TV 모드 종료',
  },
  ru: {
    code: 'U',
    name: 'русский',
    title: 'JW Cast - видео с jw.org с субтитрами на любом языке',
    description: 'Смотрите видео с jw.org и транслируйте их на телевизор с субтитрами на любом языке или скачивайте видео и файлы субтитров для плеера вроде VLC.',
    searchPlaceholder: 'Поиск или вставьте ссылку jw.org...',
    loadFailed: 'Ошибка загрузки.',
    retry: 'Повторить',
    transcript: 'Расшифровка',
    copy: 'Копировать',
    tvMode: 'Режим ТВ',
    leaveTvMode: 'Выйти из режима ТВ',
  },
  pl: {
    code: 'P',
    name: 'polski',
    title: 'JW Cast - filmy z jw.org z napisami w dowolnym języku',
    description: 'Oglądaj filmy z jw.org i przesyłaj je na telewizor z napisami w dowolnym języku albo pobierz pliki wideo i pliki napisów do odtwarzacza takiego jak VLC.',
    searchPlaceholder: 'Wyszukaj lub wklej link jw.org...',
    loadFailed: 'Ładowanie nie powiodło się.',
    retry: 'Spróbuj ponownie',
    transcript: 'Transkrypcja',
    copy: 'Kopiuj',
    tvMode: 'Tryb TV',
    leaveTvMode: 'Wyłącz tryb TV',
  },
  tl: {
    code: 'TG',
    name: 'Tagalog',
    title: 'JW Cast - mga video sa jw.org na may subtitle sa anumang wika',
    description: 'Panoorin ang mga video sa jw.org at i-cast ang mga ito sa TV mo na may subtitle sa anumang wika, o i-download ang video at subtitle files para sa VLC.',
    searchPlaceholder: 'Maghanap o mag-paste ng link ng jw.org...',
    loadFailed: 'Nabigo ang pag-load.',
    retry: 'Subukan ulit',
    transcript: 'Transkripsiyon',
    copy: 'Kopyahin',
    tvMode: 'TV mode',
    leaveTvMode: 'Umalis sa TV mode',
  },
  cmn_hans: {
    code: 'CHS',
    name: '中文简体（普通话）',
    title: 'JW Cast - 带任何语言字幕的 jw.org 视频',
    description: '把 jw.org 视频投放到电视上观看，可以配上任何语言的字幕，也可以下载视频和字幕文件，用 VLC 一类的播放器播放。',
    searchPlaceholder: '搜索或粘贴 jw.org 链接...',
    loadFailed: '加载失败。',
    retry: '重试',
    transcript: '文字记录',
    copy: '复制',
    tvMode: '电视模式',
    leaveTvMode: '退出电视模式',
  },
  da: {
    code: 'D',
    name: 'Dansk',
    title: 'JW Cast - jw.org-videoer med undertekster på alle sprog',
    description: 'Se jw.org-videoer, og cast dem til dit tv med undertekster på ethvert sprog, eller download video- og undertekstfilerne til en afspiller som VLC.',
    searchPlaceholder: 'Søg eller indsæt et jw.org-link...',
    loadFailed: 'Indlæsningen mislykkedes.',
    retry: 'Prøv igen',
    transcript: 'Udskrift',
    copy: 'Kopiér',
    tvMode: 'Tv-tilstand',
    leaveTvMode: 'Forlad tv-tilstand',
  },
  fi: {
    code: 'FI',
    name: 'suomi',
    title: 'JW Cast - jw.org-videot tekstityksellä millä tahansa kielellä',
    description: 'Katso jw.org-videoita ja lähetä ne televisioon millä tahansa kielellä tekstitettynä, tai lataa video- ja tekstitystiedostot VLC:n kaltaista soitinta varten.',
    searchPlaceholder: 'Hae tai liitä jw.org-linkki...',
    loadFailed: 'Lataus epäonnistui.',
    retry: 'Yritä uudelleen',
    transcript: 'Tekstiversio',
    copy: 'Kopioi',
    tvMode: 'TV-tila',
    leaveTvMode: 'Poistu TV-tilasta',
  },
};

/** The language in the notation of the web: `zh-hans` for `cmn_hans` */
export function langTag(locale: string): string {
  return locale.replace('cmn', 'zh').replaceAll('_', '-');
}
