import type { Video } from '~/common/types';

/** A video with only the fields that a test is about */
export function makeVideo(key: string, overrides: Partial<Video> = {}) {
  return { languageAgnosticNaturalKey: key, title: key, ...overrides } as Video;
}
