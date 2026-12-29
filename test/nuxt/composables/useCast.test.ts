import type { MediaFile } from '~/common/types';
import { createPinia, setActivePinia } from 'pinia';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePlaybackStore } from '~/features/cast/playback';
import { useCast } from '~/features/cast/useCast';
import { makeVideo } from '../../fixtures';

/**
 * The order in which things happen here is that of Google's scripts, see
 * docs/chromecast.md. test/e2e/cast.test.ts runs those scripts themselves.
 */
const A = makeVideo('vid-A');
const B = makeVideo('vid-B');
const { isAvailable, isAwaitingDevice, isConnected, castDeviceName, castFailed, isMuted, volumeLevel, ...tv } = useCast();
const fileOf = (progressiveDownloadURL: string, label = '720p') => ({ progressiveDownloadURL, label }) as MediaFile;
const castA = (quality?: string) => tv.castMedia(fileOf('a.mp4', quality), A, 'a.vtt');
const castB = () => tv.castMedia(fileOf('b.mp4'), B, null);
const playback = () => usePlaybackStore();

interface MediaInfo { contentId: string; customData: object; tracks?: object[] | null }
interface Media { activeTrackIds?: number[]; media: MediaInfo & { duration: number } }
type Session = cast.framework.CastSession;

const sdk = {
  session: null as Session | null,
  media: null as Media | null,
  player: {} as cast.framework.RemotePlayer,
  onSessionState: (_event: { sessionState: string; session: Session }) => {},
  onPlayerChange: () => {},
  setOptions: vi.fn(),
  requestSession: vi.fn<() => Promise<void>>(),
  requestSessionById: vi.fn(),
  loadMedia: vi.fn<(request: { currentTime: number; autoplay: boolean; activeTrackIds?: number[]; media: MediaInfo }) => Promise<void>>(),
  sendMessage: vi.fn(),
  seek: vi.fn(),

  start(sessionState = 'SESSION_STARTED') {
    sdk.session = {
      getSessionId: () => 'session-1',
      getCastDevice: () => ({ friendlyName: 'Tom &amp; Ann' }),
      getMediaSession: () => sdk.media,
      loadMedia: sdk.loadMedia,
      sendMessage: sdk.sendMessage,
      setVolume: async() => {},
    } as unknown as Session;
    sdk.onSessionState({ sessionState, session: sdk.session });
  },
  end() {
    const session = sdk.session!;
    sdk.onSessionState({ sessionState: 'SESSION_ENDED', session });
    sdk.session = null;
    sdk.plays(null);
  },
  plays(videoKey: string | null, state: Partial<cast.framework.RemotePlayer> = {}) {
    sdk.media = videoKey
      ? {
        activeTrackIds: [1],
        media: {
          contentId: 'a.mp4',
          duration: 100,
          tracks: [{ trackContentId: 'a.vtt' }],
          metadata: { title: videoKey },
          customData: { videoKey, quality: '720p' },
        },
        editTracksInfo: ({ activeTrackIds }: Media, onSuccess: () => void) => {
          // The answer of the TV leaves an empty list out
          sdk.media!.activeTrackIds = activeTrackIds!.length > 0 ? activeTrackIds : sdk.media!.activeTrackIds;
          onSuccess();
        },
      } as Media
      : null;
    Object.assign(sdk.player, { currentTime: 0, duration: sdk.media?.media.duration ?? 0, isPaused: false }, state);
    sdk.onPlayerChange();
  },
};

const enumOf = (...names: string[]) => Object.fromEntries(names.map(name => [name, name]));
function recordOf(...fields: string[]) {
  return class {
    constructor(...values: unknown[]) {
      for (const [i, field] of fields.entries()) {
        Object.assign(this, { [field]: values[i] });
      }
    }
  };
}

function installSdk() {
  const context = {
    setOptions: sdk.setOptions,
    requestSession: () => sdk.requestSession(),
    getCurrentSession: () => sdk.session,
    endCurrentSession: () => sdk.end(),
    getCastState: () => 'NOT_CONNECTED',
    addEventListener: (_type: string, listener: typeof sdk.onSessionState) => {
      sdk.onSessionState = listener;
    },
  };
  class RemotePlayerController {
    constructor(private player: cast.framework.RemotePlayer) {
      sdk.player = player;
    }

    addEventListener(_type: string, listener: () => void) {
      sdk.onPlayerChange = listener;
    }

    muteOrUnmute() {
      this.player.isMuted = !this.player.isMuted;
      sdk.onPlayerChange();
    }

    seek() {
      sdk.seek(this.player.currentTime);
    }
  }
  Object.assign(window, {
    cast: {
      framework: {
        CastContext: { getInstance: () => context },
        RemotePlayer: class {
          isMuted = false;
          volumeLevel = 1;
        },
        RemotePlayerController,
        RemotePlayerEventType: enumOf('ANY_CHANGE'),
        CastContextEventType: enumOf('SESSION_STATE_CHANGED'),
        SessionState: enumOf('SESSION_STARTED', 'SESSION_RESUMED', 'SESSION_ENDED'),
      },
    },
    chrome: {
      cast: {
        AutoJoinPolicy: enumOf('ORIGIN_SCOPED'),
        requestSessionById: sdk.requestSessionById,
        unescape: (name: string) => name.replace('&amp;', '&'),
        media: {
          timeout: {},
          DEFAULT_MEDIA_RECEIVER_APP_ID: 'CC1AD845',
          MediaInfo: recordOf('contentId', 'contentType'),
          LoadRequest: recordOf('media'),
          EditTracksInfoRequest: recordOf('activeTrackIds'),
          Track: recordOf('trackId', 'type'),
          TextTrackStyle: recordOf(),
          GenericMediaMetadata: recordOf(),
          TrackType: enumOf('TEXT'),
          TextTrackType: enumOf('SUBTITLES'),
          TextTrackFontGenericFamily: enumOf('SANS_SERIF'),
          TextTrackEdgeType: enumOf('OUTLINE'),
        },
      },
    },
  });
}

beforeAll(() => {
  localStorage.setItem('castSessionId', 'earlier');
  let ready = () => {};
  vi.spyOn(document.head, 'append').mockImplementationOnce(() => {
    ready = () => window.__onGCastApiAvailable(true);
  });
  tv.initCast();
  ready();
  expect(isAvailable.value).toBe(false);
  installSdk();
  ready();
});

beforeEach(() => {
  setActivePinia(createPinia());
  sdk.requestSession.mockReset().mockImplementation(async() => sdk.start());
  sdk.loadMedia.mockReset().mockImplementation(async({ currentTime, media }) => {
    sdk.plays(media.contentId === 'a.mp4' ? 'vid-A' : 'vid-B', { currentTime });
  });
  sdk.sendMessage.mockReset().mockResolvedValue(undefined);
  sdk.seek.mockReset();
  return () => {
    sdk.requestSessionById.mockReset();
    if (sdk.session) {
      sdk.end();
    }
  };
});

it('is available once the SDK is in, and rejoins the last cast without a picker', () => {
  expect(isAvailable.value).toBe(true);
  expect(sdk.setOptions).toHaveBeenCalledWith({ receiverApplicationId: 'CC1AD845', autoJoinPolicy: 'ORIGIN_SCOPED' });
  expect(sdk.requestSessionById).toHaveBeenCalledWith('earlier');
});

describe('casting', () => {
  it('goes on where the local player was, and shows what the TV reports', async() => {
    playback().position = 42;
    await castA();

    expect(sdk.loadMedia.mock.calls[0]![0]).toMatchObject({
      currentTime: 42,
      activeTrackIds: [1],
      media: { contentId: 'a.mp4', customData: { videoKey: 'vid-A', quality: '720p', captions: true }, tracks: [{ trackContentId: 'a.vtt' }] },
    });
    expect(playback().cast).toEqual({
      videoKey: 'vid-A',
      title: 'vid-A',
      url: 'a.mp4',
      quality: '720p',
      subtitleUrl: 'a.vtt',
      loading: false,
      position: 42,
      duration: 100,
      paused: false,
      captions: true,
    });
    expect(castDeviceName.value).toBe('Tom & Ann');
    expect(sdk.seek).not.toHaveBeenCalled();
  });

  it('jumps when the TV ignored where to start', async() => {
    playback().position = 42;
    sdk.loadMedia.mockImplementation(async() => sdk.plays('vid-A'));
    await castA();

    expect(sdk.seek).toHaveBeenCalledWith(42);
    expect(playback().cast!.position).toBe(42);
  });

  it('goes on as it is on the TV with another quality of the same video', async() => {
    await castA();
    sdk.plays('vid-A', { currentTime: 60, isPaused: true });
    tv.toggleCaptions();
    // The second one comes while the TV still loads the first
    await Promise.all([castA('480p'), castA('360p')]);
    for (const [request] of sdk.loadMedia.mock.calls.slice(1)) {
      expect(request).toMatchObject({ currentTime: 60, autoplay: false, activeTrackIds: [] });
    }
    expect(sdk.loadMedia.mock.lastCall![0].media.customData).toEqual({ videoKey: 'vid-A', quality: '360p', captions: false });

    await castB();
    expect(sdk.loadMedia.mock.lastCall![0]).toMatchObject({ currentTime: 0, autoplay: true });
  });

  it('leaves subtitles off that were switched off, also after a language without them', async() => {
    await castA();
    tv.toggleCaptions();
    sdk.loadMedia.mockImplementation(async({ media }) => {
      sdk.plays('vid-A');
      sdk.media = { ...sdk.media, activeTrackIds: [], media: { duration: 100, ...media } };
      sdk.onPlayerChange();
    });
    await tv.castMedia(fileOf('a.mp4'), A, null);
    expect(playback().cast).toMatchObject({ subtitleUrl: null, captions: false });
    await castA();
    expect(sdk.loadMedia.mock.lastCall![0].activeTrackIds).toEqual([]);
  });

  it('ignores a second tap while the device picker is open', async() => {
    sdk.requestSession.mockImplementationOnce(() => new Promise(() => {})).mockRejectedValue('invalid_parameter');
    const done = castA();
    await castA();
    expect(isAwaitingDevice.value).toBe(true);

    sdk.start();
    await done;
    expect(castFailed.value).toBe(false);
    expect(playback().cast).toMatchObject({ videoKey: 'vid-A', loading: false });
  });

  it('changes nothing while the device picker is open, or when it is closed', async() => {
    let dismiss = (_error: string) => {};
    sdk.requestSession.mockImplementation(() => new Promise((_, reject) => {
      dismiss = reject;
    }));
    const done = castA();
    expect(isAwaitingDevice.value).toBe(true);
    expect(playback().cast).toBeNull();

    dismiss('cancel');
    await done;
    expect(isAwaitingDevice.value).toBe(false);
    expect(playback().cast).toBeNull();
    expect(castFailed.value).toBe(false);
  });

  it('says so when no session starts', async() => {
    sdk.requestSession.mockImplementation(async() => {
      sdk.onSessionState({ sessionState: 'SESSION_START_FAILED', session: null as never });
      throw 'session_error';
    });
    await castA();
    expect(castFailed.value).toBe(true);
    expect(playback().cast).toBeNull();
  });

  it.each(['SESSION_STARTED', 'SESSION_RESUMED'])('takes %s for the session when the SDK leaves its promise pending', async state => {
    sdk.requestSession.mockImplementation(() => new Promise(() => sdk.start(state)));
    await castA();
    expect(playback().cast).toMatchObject({ videoKey: 'vid-A', loading: false });
  });

  it('falls back to what the TV still plays when a load fails', async() => {
    await castA();
    sdk.loadMedia.mockRejectedValue('load_media_failed');
    await castB();

    expect(castFailed.value).toBe(true);
    expect(playback().cast).toMatchObject({ videoKey: 'vid-A', loading: false });
  });

  it('says nothing about a load that a newer one replaced', async() => {
    sdk.start();
    let fail = (_error: string) => {};
    let land = () => {};
    sdk.loadMedia
      .mockImplementationOnce(() => new Promise((_, reject) => {
        fail = reject;
      }))
      .mockImplementationOnce(() => new Promise(resolve => {
        land = () => {
          sdk.plays('vid-B');
          resolve();
        };
      }));
    const first = castA();
    const second = castB();
    fail('session_error');
    await first;
    expect(playback().cast).toMatchObject({ videoKey: 'vid-B', loading: true });

    land();
    await second;
    expect(castFailed.value).toBe(false);
    expect(playback().cast).toMatchObject({ videoKey: 'vid-B', loading: false });
  });

  it('gives up a load when the session ends', async() => {
    sdk.start();
    sdk.loadMedia.mockImplementation(() => new Promise(() => {}));
    castA();
    expect(playback().cast!.loading).toBe(true);

    tv.stopCasting();
    expect(playback().cast).toBeNull();
    expect(isConnected.value).toBe(false);
  });
});

describe('the controls', () => {
  beforeEach(castA);

  it('show a jump and a volume before the TV confirms them, and a volume turns the sound on', () => {
    tv.seekTo(80);
    expect(playback().cast!.position).toBe(80);

    tv.toggleMute();
    expect(isMuted.value).toBe(true);
    tv.setVolume(0.3);
    expect(volumeLevel.value).toBe(0.3);
    expect(isMuted.value).toBe(false);
  });

  it('keep the volume that was set while the TV answers earlier steps', () => {
    vi.useFakeTimers();
    tv.setVolume(0.3);
    tv.setVolume(0.8);
    sdk.plays('vid-A', { volumeLevel: 0.3 });
    expect(volumeLevel.value).toBe(0.8);

    // A TV with a fixed volume
    vi.runAllTimers();
    expect(volumeLevel.value).toBe(0.3);
    vi.useRealTimers();
  });

  it('switch the subtitles, and know when there are none', () => {
    tv.toggleCaptions();
    expect(playback().cast!.captions).toBe(false);
    tv.toggleCaptions();
    expect(playback().cast!.captions).toBe(true);

    sdk.media!.media.tracks = null;
    sdk.onPlayerChange();
    expect(playback().cast!.subtitleUrl).toBeNull();
  });

  it('stay for a TV whose video ended, so that it can be disconnected', () => {
    sdk.plays(null);
    expect(playback().cast).toBeNull();
    expect(isConnected.value).toBe(true);

    tv.stopCasting();
    expect(isConnected.value).toBe(false);
  });
});

describe('coming back to a cast', () => {
  const comeBack = () => document.dispatchEvent(new Event('visibilitychange'));

  it('asks a joined TV what it plays', () => {
    sdk.start('SESSION_RESUMED');
    expect(playback().cast).toBeNull();
    expect(sdk.sendMessage).toHaveBeenCalledWith('urn:x-cast:com.google.cast.media', expect.objectContaining({ type: 'GET_STATUS' }));

    sdk.plays('vid-B', { currentTime: 30, isPaused: true });
    expect(playback().cast).toMatchObject({ videoKey: 'vid-B', position: 30, paused: true });
  });

  it('rejoins without a picker when the page comes back and the session is gone', async() => {
    await castA();
    comeBack();
    expect(sdk.requestSessionById).not.toHaveBeenCalled();

    sdk.end();
    sdk.requestSession.mockClear();
    comeBack();
    expect(sdk.requestSessionById).toHaveBeenCalledWith('session-1');
    expect(sdk.requestSession).not.toHaveBeenCalled();
  });

  it('does not rejoin while the device picker is open', async() => {
    sdk.requestSession.mockImplementation(() => new Promise(() => {}));
    const done = castA();
    comeBack();
    expect(sdk.requestSessionById).not.toHaveBeenCalled();

    sdk.start();
    await done;
  });
});
