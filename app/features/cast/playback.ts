export interface CastPlayback {
  videoKey: string;
  title: string;
  url: string;
  // The label of the file, such as 720p
  quality: string;
  subtitleUrl: string | null;
  // Until the TV reports what it was asked to load
  loading: boolean;
  position: number;
  duration: number;
  paused: boolean;
  // Whether the subtitles are switched on, also while a video has none
  captions: boolean;
}

export const usePlaybackStore = defineStore('playback', () => {
  // What the TV is playing, written by useCast; null when nothing is cast
  const cast = ref<CastPlayback | null>(null);
  // Where the selected video is in the local player. It outlives the player,
  // so it is also where the next one starts
  const position = ref(0);

  return { cast, position };
});
