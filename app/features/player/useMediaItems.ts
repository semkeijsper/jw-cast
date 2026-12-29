import type { Video } from '~/common/types';

function subtitleUrlOf(video: Video | null) {
  return video?.files.find(f => f.subtitles)?.subtitles?.url ?? null;
}

/**
 * The video in the URL, in the site, audio and subtitle language. No video
 * exists in every language: a preference that it lacks is replaced for this
 * video only, and stays saved.
 */
export function useMediaItems() {
  const route = useRoute();
  const languageStore = useLanguageStore();

  // Outlives the URL, so that the dialog keeps its content while it closes
  const lank = computed<string>(last => String(route.params.videoId || last || ''));

  // The video in the first of these languages that has it. Nothing is asked
  // while the language is unknown
  function useVideo(use: string, codes: () => (string | undefined)[]) {
    const request = useAsyncData(() => `${use}/${lank.value}/${codes()}`, async() => {
      const key = lank.value;
      const [first, second] = codes();
      if (!key || !first) {
        return null;
      }
      return await fetchVideo(first, key) ?? (second ? await fetchVideo(second, key) : null);
    });
    return {
      ...request,
      // The last answer stays until the next one is in. That is right for
      // another language, and wrong for another video
      video: computed(() => {
        const video = request.data.value;
        return video?.languageAgnosticNaturalKey === lank.value ? video : null;
      }),
      isLoading: computed(() => request.status.value === 'pending'),
      isMissing: computed(() =>
        !!lank.value && !!codes()[0] && request.status.value === 'success' && !request.data.value),
    };
  }

  const info = useVideo('info', () => [languageStore.siteCode, 'E']);

  const availableLanguages = computed(() =>
    languageStore.languages.filter(l => info.video.value?.availableLanguages.includes(l.code)));

  function firstAvailable(preferred: string, ...others: (string | undefined)[]) {
    // The full list of languages may still tell what the preferred one is
    if (languageStore.isLoading && !languageStore.findLanguage(preferred)) {
      return undefined;
    }
    return [preferred, ...others]
      .map(locale => availableLanguages.value.find(l => l.locale === locale))
      .find(Boolean);
  }

  const audioLanguage = computed(() =>
    firstAvailable(languageStore.preferredAudio, languageStore.siteLanguage, 'en'));
  const subtitleLanguage = computed(() =>
    firstAvailable(languageStore.preferredSubtitles, audioLanguage.value?.locale));

  const audio = useVideo('audio', () => [audioLanguage.value?.code]);
  const subtitles = useVideo('subtitles', () => [subtitleLanguage.value?.code]);

  return {
    lank,
    video: info.video,
    isMissing: info.isMissing,
    failed: computed(() =>
      !!info.error.value || !!audio.error.value || audio.isMissing.value
      || (languageStore.failed && !languageStore.siteCode)),
    retry() {
      languageStore.retry();
      for (const request of [info, audio]) {
        if (!request.video.value) {
          request.refresh();
        }
      }
    },

    availableLanguages,
    audioLanguage,
    videoMedia: audio.video,
    audioLoading: audio.isLoading,
    captionUrl: computed(() => subtitleUrlOf(audio.video.value)),

    subtitleLanguage,
    /** The language that was asked for, when the video lacks it or has no subtitles in it */
    missingSubtitles: computed(() => {
      const isReplaced = subtitleLanguage.value && subtitleLanguage.value.locale !== languageStore.preferredSubtitles;
      const hasNone = subtitles.video.value && !subtitles.isLoading.value && !subtitleUrlOf(subtitles.video.value)
        && !(subtitleLanguage.value?.isSignLanguage && subtitleLanguage.value === audioLanguage.value);
      return isReplaced || hasNone ? languageStore.findLanguage(languageStore.preferredSubtitles) : undefined;
    }),
    subtitleUrl: computed(() => subtitleUrlOf(subtitles.video.value)),
    subtitleLoading: subtitles.isLoading,
    subtitlesFailed: computed(() => !!subtitles.error.value),
    retrySubtitles: () => subtitles.refresh(),
  };
}
