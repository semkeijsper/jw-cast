// The part of the Google Cast Web Sender SDK this app touches

export interface CastWindow {
  // Set by the inline stub in nuxt.config.ts once the SDK reports itself ready
  __castApiReady?: boolean;
  cast?: {
    framework: {
      CastContext: { getInstance: () => CastContextInstance };
      RemotePlayer: new () => RemotePlayer;
      RemotePlayerController: new (player: RemotePlayer) => RemotePlayerController;
      RemotePlayerEventType: { ANY_CHANGE: string };
      CastContextEventType: { SESSION_STATE_CHANGED: string };
      SessionState: {
        SESSION_STARTED: string;
        SESSION_START_FAILED: string;
        SESSION_ENDED: string;
        SESSION_RESUMED: string;
      };
    };
  };
  chrome?: {
    cast: {
      media: {
        MediaInfo: new (url: string, contentType: string) => MediaInfo;
        LoadRequest: new (mediaInfo: MediaInfo) => LoadRequest;
        Track: new (id: number, type: string) => MediaTrack;
        TrackType: { TEXT: string };
        TextTrackType: { SUBTITLES: string };
        TextTrackStyle: new () => TextTrackStyle;
        TextTrackFontGenericFamily: { SANS_SERIF: string };
        TextTrackEdgeType: { OUTLINE: string };
        EditTracksInfoRequest: new (activeTrackIds: number[]) => object;
        GenericMediaMetadata: new () => { title: string };
      };
      AutoJoinPolicy: { ORIGIN_SCOPED: string };
      // Joins a session the browser still holds, without a picker; does nothing otherwise
      requestSessionById: (sessionId: string) => void;
    };
  };
}

export interface CastContextInstance {
  setOptions: (options: object) => void;
  // Settles once the session exists: null on success, rejected with a
  // chrome.cast.ErrorCode ('cancel' for a dismissed picker) otherwise
  requestSession: () => Promise<string | null | undefined>;
  getCurrentSession: () => CastSession | null;
  endCurrentSession: (stopCasting: boolean) => void;
  getCastState: () => string;
  addEventListener: (type: string, handler: (event: { sessionState: string }) => void) => void;
}

export interface CastSession {
  getSessionId: () => string;
  loadMedia: (request: LoadRequest) => Promise<void>;
  getMediaSession: () => MediaSession | null;
  sendMessage: (namespace: string, message: object) => Promise<void>;
}

export interface MediaSession {
  editTracksInfo: (request: object, onSuccess: () => void, onError: (error: unknown) => void) => void;
  getEstimatedTime: () => number;
  activeTrackIds?: number[] | null;
  playerState?: string;
  media?: MediaInfo | null;
}

export interface MediaInfo {
  metadata?: { title?: string } | null;
  tracks?: MediaTrack[] | null;
  textTrackStyle?: TextTrackStyle;
  duration?: number | null;
  customData?: { videoKey?: string } | null;
}

export interface MediaTrack {
  trackContentId: string;
  trackContentType: string;
  subtype: string;
  name: string;
}

export interface LoadRequest {
  activeTrackIds: number[];
  currentTime: number;
}

export interface TextTrackStyle {
  fontGenericFamily: string;
  fontScale: number;
  foregroundColor: string;
  backgroundColor: string;
  edgeType: string;
  edgeColor: string;
}

export interface RemotePlayer {
  isMuted: boolean;
  volumeLevel: number;
  currentTime: number;
  duration: number;
  canSeek: boolean;
  canPause: boolean;
  displayName: string;
}

export interface RemotePlayerController {
  addEventListener: (type: string, handler: () => void) => void;
  playOrPause: () => void;
  muteOrUnmute: () => void;
  setVolumeLevel: () => void;
  seek: () => void;
}
