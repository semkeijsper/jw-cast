import type { Mock } from 'vitest';
import type { Ref } from 'vue';
import type { MediaFile, Video } from '~/common/types';
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePlaybackStore } from '~/features/cast/playback';
import VideoDialog from '~/features/player/VideoDialog.vue';
import { makeVideo } from '../../fixtures';
import { visit } from '../../visit';

const { server } = vi.hoisted(() => ({ server: { isDown: false } }));
vi.mock('~/common/api', async original => ({
  ...await original<object>(),
  fetchLanguages: async() => [
    { code: 'E', locale: 'en', name: 'English', vernacular: 'English' },
    { code: 'S', locale: 'es', name: 'Spanish', vernacular: 'español' },
  ],
  fetchTranslations: async() => ({ btnPlay: 'Play' }),
  fetchVideo: async(code: string, lank: string) => server.isDown
    ? Promise.reject(new Error('down'))
    : makeVideo(lank, {
      guid: `${lank}-${code}`,
      availableLanguages: ['E', 'S'],
      images: { wss: { lg: '' } },
      files: ['480p', '720p'].map(label => ({
        label,
        progressiveDownloadURL: `${lank}-${code}-${label}.mp4`,
        subtitles: { url: `${lank}-${code}.vtt` },
      })),
    } as unknown as Video),
}));

// The real one needs a browser that plays video
const { element } = vi.hoisted(() => ({ element: { currentTime: 0 } }));
vi.mock('~/features/player/VideoPlayer.vue', () => ({
  default: defineComponent({
    name: 'VideoPlayer',
    emits: ['error', 'update:playing'],
    setup(_, { expose }) {
      expose({ video: element });
      return () => h('div', { class: 'video-player' });
    },
  }),
}));

const { tv } = vi.hoisted(() => ({
  tv: {} as { isAvailable: Ref<boolean>; isConnected: Ref<boolean>; castDeviceName: Ref<string>; castMedia: Mock; seekTo: Mock },
}));
mockNuxtImport('useCast', original => () => ({ ...original(), ...tv }));

let wrapper: Awaited<ReturnType<typeof mountSuspended>>;
const dialog = () => document.querySelector('.v-overlay-container')!;
const player = () => wrapper.findComponent({ name: 'VideoPlayer' }).vm;
const plays = () => !!dialog().querySelector('.video-player');
const playButton = () => dialog().querySelector<HTMLElement>('.player-overlay button[aria-label="Play"]');
const languageFields = () => wrapper.findAllComponents({ name: 'LanguageSelect' });
const playback = () => usePlaybackStore();

function castsTo(videoKey: string, position: number) {
  tv.isConnected.value = true;
  playback().cast = {
    videoKey,
    title: videoKey,
    url: `${videoKey}-E-480p.mp4`,
    quality: '480p',
    subtitleUrl: `${videoKey}-E.vtt`,
    position,
    duration: 100,
    loading: false,
    paused: false,
    captions: true,
  };
}
function castEnds() {
  tv.isConnected.value = false;
  playback().cast = null;
}

beforeEach(async() => {
  Object.assign(tv, { isAvailable: ref(false), isConnected: ref(false), castDeviceName: ref(''), seekTo: vi.fn() });
  tv.castMedia = vi.fn((file: MediaFile, _, subtitleUrl: string | null) => {
    Object.assign(playback().cast ?? {}, { url: file.progressiveDownloadURL, subtitleUrl });
  });
  element.currentTime = 0;
  wrapper = await mountSuspended(VideoDialog, { route: '/en' });
});
afterEach(() => {
  wrapper.unmount();
  playback().cast = null;
  server.isDown = false;
  Object.assign(useLanguageStore(), { videoLanguage: undefined, subtitleLanguage: undefined });
});

async function open(lank: string) {
  await visit(`/en/${lank}`);
  await vi.waitFor(() => expect(plays() || !!playButton()).toBe(true));
}

it('has a cast button only in a browser that can cast', async() => {
  await open('vid-A');
  const castButton = () => wrapper.findComponent({ name: 'CastButton' }).findComponent({ name: 'VBtn' });
  expect(castButton().exists()).toBe(false);
  tv.isAvailable.value = true;
  await vi.waitFor(() => expect(castButton().props('disabled')).toBe(false));
});

describe('with a TV connected', () => {
  it('plays a video that is opened there, and shows its name', async() => {
    tv.isConnected.value = true;
    tv.castDeviceName.value = 'Living room';
    await open('vid-A');

    expect(plays()).toBe(false);
    expect(dialog().textContent).toContain('Living room');
    playButton()!.click();
    expect(tv.castMedia).toHaveBeenCalledWith(
      expect.objectContaining({ progressiveDownloadURL: 'vid-A-E-720p.mp4' }),
      expect.objectContaining({ title: 'vid-A' }),
      'vid-A-E.vtt',
    );
  });

  it('leaves a video alone that already plays here, until it is paused', async() => {
    await open('vid-A');
    player().$emit('update:playing', true);
    tv.isConnected.value = true;
    await flushPromises();
    expect(plays()).toBe(true);

    player().$emit('update:playing', false);
    await nextTick();
    expect(plays()).toBe(false);
    expect(playButton()).toBeTruthy();
  });

  it('takes a video over that is only paused here', async() => {
    await open('vid-A');
    tv.isConnected.value = true;
    await flushPromises();
    expect(plays()).toBe(false);
  });

  it('sends a language that is picked here to the TV, in the quality that it plays', async() => {
    castsTo('vid-B', 10);
    await open('vid-A');
    castsTo('vid-A', 10);
    await flushPromises();
    expect(tv.castMedia).not.toHaveBeenCalled();

    const [audio, subtitles] = languageFields();
    audio!.vm.$emit('update:modelValue', 'es');
    await vi.waitFor(() => expect(tv.castMedia).toHaveBeenCalledTimes(1));
    expect(tv.castMedia.mock.lastCall).toMatchObject([{ progressiveDownloadURL: 'vid-A-S-480p.mp4' }, { title: 'vid-A' }, 'vid-A-E.vtt']);

    subtitles!.vm.$emit('update:modelValue', 'es');
    await vi.waitFor(() => expect(tv.castMedia).toHaveBeenCalledTimes(2));
    expect(tv.castMedia.mock.lastCall).toMatchObject([{ progressiveDownloadURL: 'vid-A-S-480p.mp4' }, { title: 'vid-A' }, 'vid-A-S.vtt']);
  });

  it.each([0, 1])('leaves the TV alone while a language that is picked here cannot load', async index => {
    castsTo('vid-B', 10);
    await open('vid-A');
    castsTo('vid-A', 10);
    server.isDown = true;
    languageFields()[index]!.vm.$emit('update:modelValue', 'es');
    const retry = () => dialog().querySelector<HTMLElement>('button[aria-label="Retry"], .load-failed button');
    await vi.waitFor(() => expect(retry()).toBeTruthy());
    expect(tv.castMedia).not.toHaveBeenCalled();

    server.isDown = false;
    retry()!.click();
    await vi.waitFor(() => expect(tv.castMedia).toHaveBeenCalledTimes(1));
  });

  it('sends another audio language while the subtitles cannot load, and the subtitles after a retry', async() => {
    castsTo('vid-B', 10);
    await open('vid-A');
    castsTo('vid-A', 10);
    const [audio, subtitles] = languageFields();
    server.isDown = true;
    subtitles!.vm.$emit('update:modelValue', 'es');
    await vi.waitFor(() => expect(subtitles!.props('failed')).toBe(true));
    server.isDown = false;

    audio!.vm.$emit('update:modelValue', 'es');
    await vi.waitFor(() => expect(tv.castMedia).toHaveBeenCalledTimes(1));
    expect(tv.castMedia.mock.lastCall).toMatchObject([{ progressiveDownloadURL: 'vid-A-S-480p.mp4' }, {}, null]);
    subtitles!.vm.$emit('retry');
    await vi.waitFor(() => expect(tv.castMedia).toHaveBeenCalledTimes(2));
    expect(tv.castMedia.mock.lastCall![2]).toBe('vid-A-S.vtt');
  });

  it('keeps a language that is picked here while the TV plays another video', async() => {
    castsTo('vid-B', 10);
    await open('vid-A');
    const audio = languageFields()[0]!;
    audio.vm.$emit('update:modelValue', 'es');
    await vi.waitFor(() => expect(audio.props('modelValue')).toBe('es'));
    await vi.waitFor(() => expect(audio.findComponent({ name: 'VAutocomplete' }).props('loading')).toBe(false));
    castsTo('vid-A', 10);
    await flushPromises();
    expect(tv.castMedia).not.toHaveBeenCalled();
  });

  it('shows the play button again while the TV plays another video', async() => {
    castsTo('vid-B', 10);
    await open('vid-A');
    expect(playButton()).toBeTruthy();
  });
});

it('offers to try again when the video stops with an error, or to play it on the TV', async() => {
  await open('vid-A');
  player().$emit('error');
  await nextTick();
  expect(plays()).toBe(false);
  const retry = () => dialog().querySelector<HTMLElement>('.player-overlay .v-alert button');
  expect(retry()).toBeTruthy();

  tv.isConnected.value = true;
  await nextTick();
  expect(retry()).toBeNull();
  expect(playButton()).toBeTruthy();

  tv.isConnected.value = false;
  await nextTick();
  retry()!.click();
  await nextTick();
  expect(plays()).toBe(true);
});

it('shows no play button for the TV while it closes', async() => {
  await open('vid-A');
  await visit('/en');
  await nextTick();
  expect(dialog().querySelector('.player-frame')).toBeTruthy();
  expect(playButton()).toBeNull();
});

describe('when casting ends', () => {
  it('goes on here where the TV was', async() => {
    await open('vid-A');
    castsTo('vid-A', 40);
    await flushPromises();
    expect(plays()).toBe(false);
    expect(playButton()).toBeNull();

    castEnds();
    await flushPromises();
    expect(plays()).toBe(true);
    expect(playback().position).toBe(40);
  });

  it('starts at the beginning after a video that was finished', async() => {
    await open('vid-A');
    castsTo('vid-A', 98);
    await flushPromises();
    castEnds();
    await flushPromises();
    expect(playback().position).toBe(0);
  });

  it('keeps its own place when the TV went on to another video', async() => {
    await open('vid-A');
    castsTo('vid-A', 40);
    await flushPromises();
    playback().position = 5;
    castsTo('vid-B', 0);
    await flushPromises();
    expect(playback().position).toBe(5);
  });
});

it('jumps where the video plays', async() => {
  await open('vid-A');
  const seek = (seconds: number) => wrapper.findComponent({ name: 'TranscriptPanel' }).vm.$emit('seek', seconds);
  [...dialog().querySelectorAll('button')].find(b => b.textContent.includes('Transcript'))!.click();
  await flushPromises();

  seek(12);
  expect(element.currentTime).toBe(12);
  expect(playback().position).toBe(12);

  castsTo('vid-A', 40);
  await flushPromises();
  seek(70);
  expect(tv.seekTo).toHaveBeenCalledWith(70);
  expect(element.currentTime).toBe(12);
});
