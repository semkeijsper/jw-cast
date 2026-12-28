import type { Mock } from 'vitest';
import type { Ref } from 'vue';
import type { Video } from '~/common/types';
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePlaybackStore } from '~/features/cast/playback';
import VideoDialog from '~/features/player/VideoDialog.vue';
import { makeVideo } from '../../fixtures';
import { visit } from '../../visit';

vi.mock('~/common/api', async original => ({
  ...await original<object>(),
  fetchLanguages: async() => [{ code: 'E', locale: 'en', name: 'English', vernacular: 'English' }],
  fetchTranslations: async() => ({ btnPlay: 'Play' }),
  fetchVideo: async(_: string, lank: string) => makeVideo(lank, {
    guid: lank,
    availableLanguages: ['E'],
    images: { wss: { lg: '' } },
    files: [{ label: '720p', progressiveDownloadURL: `${lank}.mp4`, subtitles: { url: `${lank}.vtt` } }],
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
  tv: {} as { isConnected: Ref<boolean>; castDeviceName: Ref<string>; castMedia: Mock; seekTo: Mock },
}));
mockNuxtImport('useCast', original => () => ({ ...original(), ...tv }));

let wrapper: Awaited<ReturnType<typeof mountSuspended>>;
const dialog = () => document.querySelector('.v-overlay-container')!;
const player = () => wrapper.findComponent({ name: 'VideoPlayer' }).vm;
const plays = () => !!dialog().querySelector('.video-player');
const playButton = () => dialog().querySelector<HTMLElement>('.player-overlay button[aria-label="Play"]');
const playback = () => usePlaybackStore();

function castsTo(videoKey: string, position: number) {
  tv.isConnected.value = true;
  playback().cast = { videoKey, title: videoKey, position, duration: 100, loading: false, paused: false, captions: true };
}
function castEnds() {
  tv.isConnected.value = false;
  playback().cast = null;
}

beforeEach(async() => {
  Object.assign(tv, { isConnected: ref(false), castDeviceName: ref(''), castMedia: vi.fn(), seekTo: vi.fn() });
  element.currentTime = 0;
  wrapper = await mountSuspended(VideoDialog, { route: '/en' });
});
afterEach(() => {
  wrapper.unmount();
  playback().cast = null;
});

async function open(lank: string) {
  await visit(`/en/${lank}`);
  await vi.waitFor(() => expect(plays() || !!playButton()).toBe(true));
}

describe('with a TV connected', () => {
  it('plays a video that is opened there, and shows its name', async() => {
    tv.isConnected.value = true;
    tv.castDeviceName.value = 'Living room';
    await open('vid-A');

    expect(plays()).toBe(false);
    expect(dialog().textContent).toContain('Living room');
    playButton()!.click();
    expect(tv.castMedia).toHaveBeenCalledWith('vid-A.mp4', expect.objectContaining({ title: 'vid-A' }), 'vid-A.vtt');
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
