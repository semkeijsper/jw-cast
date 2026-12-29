import type { Language, Video } from '~/common/types';
import { createPinia, disposePinia, getActivePinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope } from 'vue';
import { useLanguageStore } from '~/common/language';
import { useMediaItems } from '~/features/player/useMediaItems';
import { makeVideo } from '../../fixtures';
import { setCookie, visit } from '../../visit';

const { fetchVideo, fetchLanguages } = vi.hoisted(() => ({
  fetchVideo: vi.fn<(code: string, lank: string) => Promise<Video | null>>(),
  fetchLanguages: vi.fn<() => Promise<Language[]>>(),
}));
vi.mock('~/common/api', () => ({
  fetchVideo,
  fetchLanguages,
  fetchTranslations: () => Promise.resolve({}),
}));

const languages: Language[] = [
  { code: 'O', locale: 'nl', vernacular: 'Nederlands', name: 'Dutch' },
  { code: 'E', locale: 'en', vernacular: 'English', name: 'English' },
  { code: 'S', locale: 'es', vernacular: 'español', name: 'Spanish' },
  { code: 'SW', locale: 'sw', vernacular: 'Kiswahili', name: 'Swahili' },
  { code: 'NGT', locale: 'dse', vernacular: 'Nederlandse Gebarentaal', name: 'Dutch Sign Language', isSignLanguage: true },
];

/** jw.org has the video in these languages, and in no other */
function release(codes: string[]) {
  fetchVideo.mockImplementation(async(code, lank) => {
    if (!codes.includes(code)) {
      return null;
    }
    const files = [{ subtitles: { url: `${lank}-${code}.vtt` } }] as Video['files'];
    return makeVideo(lank, { title: `${lank} in ${code}`, availableLanguages: codes, files });
  });
}

let scope = effectScope();
async function open(path: string) {
  await visit(path);
  return scope.run(useMediaItems)!;
}

async function subtitlesOf(items: ReturnType<typeof useMediaItems>, url: string) {
  await vi.waitFor(() => expect(items.subtitleUrl.value).toBe(url));
}

beforeEach(() => {
  scope = effectScope();
  setActivePinia(createPinia());
  clearNuxtData();
  fetchLanguages.mockReset().mockResolvedValue(languages);
  setCookie('jw_videoLanguage', 'en');
  setCookie('jw_subtitleLanguage', 'nl');
});

afterEach(() => {
  scope.stop();
  disposePinia(getActivePinia()!);
  fetchVideo.mockReset();
});

describe('useMediaItems', () => {
  it('fetches title, audio and subtitles each in their own language', async() => {
    release(['E', 'O', 'S']);
    const items = await open('/es/pub-a');
    await subtitlesOf(items, 'pub-a-O.vtt');

    expect(items.video.value?.title).toBe('pub-a in S');
    expect(items.videoMedia.value?.title).toBe('pub-a in E');
    expect(items.captionUrl.value).toBe('pub-a-E.vtt');
    expect(items.missingSubtitles.value).toBeUndefined();
  });

  it('leaves the subtitles alone when the audio changes', async() => {
    release(['E', 'O', 'S']);
    const items = await open('/es/pub-a');
    await subtitlesOf(items, 'pub-a-O.vtt');

    useLanguageStore().videoLanguage = 'es';
    expect(items.audioLoading.value).toBe(true);
    await vi.waitFor(() => expect(items.videoMedia.value?.title).toBe('pub-a in S'));
    expect(items.audioLoading.value).toBe(false);
    expect(items.subtitleUrl.value).toBe('pub-a-O.vtt');
  });

  it('starts new visitors with subtitles in the site language', async() => {
    release(['E', 'O', 'S']);
    const store = useLanguageStore();
    store.videoLanguage = undefined;
    store.subtitleLanguage = undefined;

    const items = await open('/es/pub-a');
    await subtitlesOf(items, 'pub-a-S.vtt');
    expect(items.audioLanguage.value?.locale).toBe('en');
  });

  it('takes the audio language for subtitles that the video lacks, and keeps the choice', async() => {
    release(['E', 'S']);
    const items = await open('/en/pub-a');
    await subtitlesOf(items, 'pub-a-E.vtt');

    expect(items.missingSubtitles.value?.name).toBe('Dutch');
    expect(useLanguageStore().subtitleLanguage).toBe('nl');

    useLanguageStore().videoLanguage = 'es';
    await subtitlesOf(items, 'pub-a-S.vtt');
  });

  it('says which language has the video without subtitles', async() => {
    release(['O', 'E']);
    fetchVideo.mockImplementation(async(code, lank) => makeVideo(lank, {
      availableLanguages: ['O', 'E'],
      files: (code === 'E' ? [{ subtitles: { url: 'en.vtt' } }] : [{}]) as Video['files'],
    }));
    const items = await open('/en/pub-a');
    await vi.waitFor(() => expect(items.missingSubtitles.value?.locale).toBe('nl'));

    const named: unknown[] = [];
    scope.run(() => watch(items.missingSubtitles, language => named.push(language?.locale), { flush: 'sync' }));
    useLanguageStore().subtitleLanguage = 'en';
    await subtitlesOf(items, 'en.vtt');
    expect(named).toEqual([undefined]);
  });

  it('misses the subtitles of a sign language only with other audio, because it never has them', async() => {
    setCookie('jw_videoLanguage', '');
    setCookie('jw_subtitleLanguage', '');
    fetchVideo.mockImplementation(async(code, lank) =>
      makeVideo(lank, { title: `${lank} in ${code}`, availableLanguages: ['NGT', 'E'], files: [{}] as Video['files'] }));
    const items = await open('/dse/pub-a');
    await vi.waitFor(() => expect(items.videoMedia.value?.title).toBe('pub-a in NGT'));
    await vi.waitFor(() => expect(items.subtitleLoading.value).toBe(false));
    expect(items.subtitleLanguage.value?.locale).toBe('dse');
    expect(items.missingSubtitles.value).toBeUndefined();

    useLanguageStore().videoLanguage = 'en';
    expect(items.missingSubtitles.value?.locale).toBe('dse');
  });

  it('takes the site language for audio that the video lacks', async() => {
    release(['S', 'E']);
    useLanguageStore().videoLanguage = 'nl';
    const items = await open('/es/pub-a');

    await vi.waitFor(() => expect(items.videoMedia.value?.title).toBe('pub-a in S'));
    expect(items.availableLanguages.value.map(l => l.locale)).toEqual(['en', 'es']);
  });

  it('opens in English what the site language lacks', async() => {
    release(['E']);
    const items = await open('/es/pub-a');

    await vi.waitFor(() => expect(items.videoMedia.value).not.toBeNull());
    expect(items.video.value?.title).toBe('pub-a in E');
    expect(items.isMissing.value).toBe(false);
  });

  it('knows when there is no such video', async() => {
    release([]);
    const items = await open('/es/pub-a');
    expect(items.isMissing.value).toBe(false);

    await vi.waitFor(() => expect(items.isMissing.value).toBe(true));
    expect(items.failed.value).toBe(false);
  });

  it('waits for the list of languages when a choice is not in it yet', async() => {
    release(['E', 'SW']);
    let answer = (_: Language[]) => {};
    fetchLanguages.mockReturnValue(new Promise(resolve => {
      answer = resolve;
    }));
    useLanguageStore().videoLanguage = 'sw';
    const items = await open('/en/pub-a');
    await vi.waitFor(() => expect(items.video.value).not.toBeNull());
    expect(items.audioLanguage.value).toBeUndefined();

    answer(languages);
    await vi.waitFor(() => expect(items.videoMedia.value?.title).toBe('pub-a in SW'));
    expect(fetchVideo.mock.calls.filter(([code]) => code === 'E')).toHaveLength(1);
  });

  it('shows nothing of another video while the next one loads', async() => {
    release(['E', 'O']);
    const items = await open('/en/pub-a');
    await subtitlesOf(items, 'pub-a-O.vtt');

    await visit('/en/pub-b');
    expect(items.video.value).toBeNull();
    expect(items.videoMedia.value).toBeNull();
    expect(items.subtitleUrl.value).toBeNull();
    await subtitlesOf(items, 'pub-b-O.vtt');
  });

  it('keeps the video while the dialog closes', async() => {
    release(['E', 'O']);
    const items = await open('/en/pub-a');
    await vi.waitFor(() => expect(items.videoMedia.value).not.toBeNull());

    await visit('/en');
    expect(items.videoMedia.value?.title).toBe('pub-a in E');
  });

  it('ignores an answer that a later choice has overtaken', async() => {
    release(['E', 'O', 'S']);
    const items = await open('/en/pub-a');
    await subtitlesOf(items, 'pub-a-O.vtt');

    const answers: Record<string, () => void> = {};
    fetchVideo.mockImplementation((code, lank) => new Promise(resolve => {
      answers[code] = () => resolve(makeVideo(lank, { files: [{ subtitles: { url: `${code}.vtt` } }] as Video['files'] }));
    }));
    const store = useLanguageStore();
    store.subtitleLanguage = 'es';
    await nextTick();
    store.subtitleLanguage = 'en';
    await vi.waitFor(() => expect(Object.keys(answers)).toEqual(['S', 'E']));

    answers.E!();
    await subtitlesOf(items, 'E.vtt');
    answers.S!();
    await new Promise(resolve => setTimeout(resolve));
    expect(items.subtitleUrl.value).toBe('E.vtt');
  });

  it('can be tried again after a failure', async() => {
    fetchVideo.mockRejectedValue(new Error('offline'));
    const items = await open('/en/pub-a');
    await vi.waitFor(() => expect(items.failed.value).toBe(true));

    release(['E', 'O']);
    items.retry();
    await subtitlesOf(items, 'pub-a-O.vtt');
    expect(items.failed.value).toBe(false);
  });

  it('still plays when only the subtitles fail', async() => {
    release(['E', 'O']);
    const answer = fetchVideo.getMockImplementation()!;
    fetchVideo.mockImplementation((code, lank) =>
      (code === 'O' ? Promise.reject(new Error('offline')) : answer(code, lank)));
    const items = await open('/en/pub-a');

    await vi.waitFor(() => expect(items.subtitlesFailed.value).toBe(true));
    expect(items.failed.value).toBe(false);
    expect(items.videoMedia.value).not.toBeNull();

    release(['E', 'O']);
    items.retrySubtitles();
    await subtitlesOf(items, 'pub-a-O.vtt');
  });
});
