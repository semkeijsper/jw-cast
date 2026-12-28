import type { Category, Language, MediaFile, Translations, Video } from '~/common/types';

export const MEDIATOR_URL = 'https://b.jw-cdn.org/apis/mediator/v1';

export async function fetchLanguages(code: string): Promise<Language[]> {
  const { languages } = await $fetch<{ languages: Language[] }>(
    `${MEDIATOR_URL}/languages/${code}/all?clientType=www`,
  );
  return languages;
}

export async function fetchTranslations(code: string): Promise<Translations | undefined> {
  const response = await $fetch<{ translations: { [key: string]: Translations } }>(
    `${MEDIATOR_URL}/translations/${code}`,
  );
  return response.translations[code];
}

export async function fetchCategory(code: string, name: string, limit?: number): Promise<Category> {
  const base = `${MEDIATOR_URL}/categories/${code}/${name}?detailed=1&clientType=www`;
  const url = limit ? `${base}&limit=${limit}` : base;
  return (await $fetch<{ category: Category }>(url)).category;
}

export async function fetchMediaItem(langCode: string, lank: string): Promise<Video | undefined> {
  const { media } = await $fetch<{ media: Video[] }>(
    `${MEDIATOR_URL}/media-items/${langCode}/${lank}?clientType=www`,
  );
  return media[0];
}

// 144p exists only as a low-bandwidth fallback; hide it from download/cast pickers
export function downloadableFiles(video: Video | null): MediaFile[] {
  return video?.files.filter(f => f.label !== '144p') ?? [];
}

export function bestFile(video: Video | null): MediaFile | undefined {
  return downloadableFiles(video).at(-1);
}
