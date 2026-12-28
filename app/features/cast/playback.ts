export interface CastPlayback {
  videoKey: string;
  // True from the load request until the receiver reports the media
  loading: boolean;
  position: number;
  duration: number;
  paused: boolean;
}

export const usePlaybackStore = defineStore('playback', () => {
  // What the receiver is playing, written by useCast; null when nothing is cast
  const cast = ref<CastPlayback | null>(null);
  // Where the selected video is in the local player. It outlives the player,
  // so it is also where the next one starts
  const position = ref(0);

  return { cast, position };
});
