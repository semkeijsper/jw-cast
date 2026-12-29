/**
 * A TV for Google's own Cast scripts, which run on it unchanged. It stands in for
 * the browser's part, the Presentation API, and speaks the messages of Chromium's
 * `cast_internal_message_util.cc` and `CafMessageHandler.java`. What it plays is in
 * localStorage, so it plays on when the page is gone.
 */
export interface Tv {
  /** How long it takes to answer */
  delay: number;
  /** What goes wrong next: the name of the error that the device picker ends in, or `load` */
  fail: string | null;
  /** How often somebody picked a device */
  picked: number;
  /** The last file it was asked to play */
  loaded: { currentTime: number; activeTrackIds: number[] | null; media: { contentId: string; metadata: { title: string }; tracks: { trackContentId: string }[] | null } } | null;
  /** Ends the session as when the TV is switched off */
  lose: () => void;
  /** Ends the session as when the phone slept: the TV plays on */
  drop: () => void;
  /** What it plays now */
  media: () => { playerState: string; currentTime: number; activeTrackIds: number[] } | undefined;
}

/** Runs in the page, before anything else */
export function installTv(friendlyName: string) {
  interface Media { mediaSessionId: number; playerState: string; idleReason?: string; currentTime: number; at: number; activeTrackIds: number[] }
  interface State { sessionId: string; volume: { level: number; muted: boolean }; media?: Media }
  interface Message { type: string; message?: any; sequenceNumber?: number; clientId?: string }

  // TypeScript does not have it yet
  const { PresentationRequest } = window as unknown as { PresentationRequest: { prototype: object } };

  const read = (): State | null => JSON.parse(localStorage.getItem('tv') ?? 'null');
  const write = (state: State | null) => localStorage.setItem('tv', JSON.stringify(state));
  const now = (media: Media) => media.currentTime + (media.playerState === 'PLAYING' ? (Date.now() - media.at) / 1000 : 0);

  let connection: Connection | undefined;
  const tv: Tv = {
    delay: 0,
    fail: null,
    picked: 0,
    loaded: null,
    lose: () => {
      write(null);
      connection!.onterminate();
    },
    drop: () => connection!.onclose({ reason: 'closed' }),
    media: () => {
      const media = read()?.media;
      return media && { ...media, currentTime: now(media) };
    },
  };
  (window as unknown as { tv: Tv }).tv = tv;

  function session({ sessionId, volume }: State) {
    return {
      sessionId,
      appId: 'CC1AD845',
      displayName: 'Default Media Receiver',
      statusText: '',
      appImages: [],
      namespaces: [{ name: 'urn:x-cast:com.google.cast.media' }],
      media: [],
      status: 'connected',
      receiver: { friendlyName, label: 'tv', volume, isActiveInput: null, receiverType: 'cast' },
    };
  }
  function mediaStatus(media?: Media) {
    const status = media ? [{ ...media, currentTime: now(media), sessionId: read()!.sessionId, playbackRate: 1, supportedMediaCommands: ['pause', 'seek'] }] : [];
    return { type: 'MEDIA_STATUS', status };
  }

  class Connection {
    state = 'connected';
    clientId = '';

    constructor(private started: boolean) {}

    onmessage = (_event: { data: string }) => {};
    onclose = (_event: { reason: string }) => {};
    onterminate = () => {};

    answer(type: string, message: object | null, sequenceNumber?: number) {
      this.onmessage({ data: JSON.stringify({ type, message, sequenceNumber, clientId: this.clientId }) });
    }

    send(data: string) {
      const message: Message = JSON.parse(data);
      this.clientId = message.clientId!;
      setTimeout(() => this.receive(message), tv.delay);
    }

    close() {}

    receive({ type, message, sequenceNumber }: Message) {
      const state = read();
      if (!state || this !== connection) {
        return;
      }
      const { media } = state;
      const update = (change: Partial<Media>) => {
        state.media = { ...media!, currentTime: media ? now(media) : 0, at: Date.now(), ...change };
        write(state);
        this.answer('v2_message', mediaStatus(state.media), sequenceNumber);
      };
      const commands: Record<string, () => void> = {
        client_connect: () => {
          if (this.started) {
            this.answer('receiver_action', { action: 'cast', receiver: session(state).receiver });
          }
          this.answer('new_session', session(state));
        },
        app_message: () => {
          this.answer('app_message', null, sequenceNumber);
          this.answer('v2_message', mediaStatus(media));
        },
        LOAD: () => {
          if (tv.fail === 'load') {
            this.answer('v2_message', { type: 'LOAD_FAILED' }, sequenceNumber);
            return;
          }
          if (media) {
            this.answer('v2_message', mediaStatus({ ...media, playerState: 'IDLE', idleReason: 'INTERRUPTED' }));
          }
          tv.loaded = message;
          update({
            mediaSessionId: (media?.mediaSessionId ?? 0) + 1,
            playerState: message.autoplay === false ? 'PAUSED' : 'PLAYING',
            currentTime: message.currentTime,
            activeTrackIds: message.activeTrackIds ?? [],
            media: { ...message.media, duration: 200 },
          } as Partial<Media>);
        },
        PLAY: () => update({ playerState: 'PLAYING' }),
        PAUSE: () => update({ playerState: 'PAUSED' }),
        SEEK: () => update({ currentTime: message.currentTime }),
        EDIT_TRACKS_INFO: () => update({ activeTrackIds: message.activeTrackIds }),
        MEDIA_GET_STATUS: () => update({}),
        SET_VOLUME: () => {
          state.volume = { level: message.volume.level ?? state.volume.level, muted: message.volume.muted ?? state.volume.muted };
          write(state);
          this.answer('update_session', session(state));
          this.answer('v2_message', null, sequenceNumber);
        },
        STOP: () => {
          write(null);
          this.answer('v2_message', null, sequenceNumber);
          this.onterminate();
        },
      };
      commands[type === 'v2_message' ? message.type : type]?.();
    }
  }

  Object.assign(PresentationRequest.prototype, {
    getAvailability: async() => ({ value: true }),

    async start() {
      tv.picked++;
      if (tv.fail && tv.fail !== 'load') {
        throw new DOMException('', tv.fail);
      }
      // A device that is picked starts its receiver again, whatever it was playing
      write({ sessionId: `session-${Date.now()}`, volume: { level: 0.5, muted: false } });
      return connection = new Connection(true);
    },

    // As for a tab that was closed and opened again: `auto-join` finds nothing
    async reconnect(id: string) {
      if (id !== `cast-session_${read()?.sessionId}`) {
        throw new DOMException('', 'NotFoundError');
      }
      return connection = new Connection(false);
    },
  });
}
