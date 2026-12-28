import type { Category, Language, MediaFile, Translations, Video } from '~/common/types';

function mediator<T>(path: string, query?: object) {
  return $fetch<T>(`https://b.jw-cdn.org/apis/mediator/v1/${path}`, { query: { clientType: 'www', ...query } });
}

// Every video that came in, by language and key. A category holds its videos
// complete, so opening one from the catalog needs no request
const videos = new Map<string, Video>();

/** All languages, with their names written in the language `code`; `-` writes each in its own */
export async function fetchLanguages(code: string): Promise<Language[]> {
  return (await mediator<{ languages: Language[] }>(`languages/${code}/all`)).languages;
}

export async function fetchTranslations(code: string): Promise<Translations> {
  return (await mediator<{ translations: Record<string, Translations> }>(`translations/${code}`)).translations[code]!;
}

/** Null when jw.org does not have the category in this language */
export async function fetchCategory(code: string, name: string, limit?: number): Promise<Category | null> {
  try {
    const { category } = await mediator<{ category: Category }>(`categories/${code}/${name}`, { detailed: 1, limit });
    for (const video of category.media) {
      videos.set(`${code}/${video.languageAgnosticNaturalKey}`, video);
    }
    return category;
  }
  catch (error) {
    if ((error as { status?: number }).status === 404) {
      return null;
    }
    throw error;
  }
}

/** Null when the video does not exist in this language */
export async function fetchVideo(code: string, lank: string): Promise<Video | null> {
  const key = `${code}/${lank}`;
  if (!videos.has(key)) {
    const { media } = await mediator<{ media: Video[] }>(`media-items/${code}/${encodeURIComponent(lank)}`);
    if (!media[0]) {
      return null;
    }
    videos.set(key, media[0]);
  }
  return videos.get(key)!;
}

/**
 * Best quality first. Without 144p, which is only there for a slow connection,
 * and without the copies with English subtitles in the picture (`_s-SWB`) or a
 * voice that describes it (`_s-Vad`), unless jw.org has nothing else
 */
export function downloadableFiles(video: Video): MediaFile[] {
  const files = video.files.filter(file => file.label !== '144p').toReversed();
  const clean = files.filter(file => !file.progressiveDownloadURL.includes('_s-'));
  return clean.length > 0 ? clean : files;
}
