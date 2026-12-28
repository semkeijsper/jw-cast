<template>
  <v-dialog
    :aria-label="video?.title"
    :close-on-back="false"
    :fullscreen="smAndDown || fullscreen"
    :max-width="transcriptShown ? 1240 : 900"
    :model-value="open"
    transition="dialog-bottom-transition"
    @after-leave="opener?.focus({ preventScroll: true })"
    @update:model-value="close"
  >
    <v-card
      :class="[
        transcriptShown && (smAndDown ? 'transcript-below' : 'transcript-beside'),
        { 'above-cast-bar': smAndDown && (playback.cast || isConnected), 'fullscreen': fullscreen },
      ]"
    >
      <v-toolbar density="compact">
        <v-toolbar-title class="dialog-title">
          {{ video ? `${video.title} (${video.durationFormattedHHMM})` : '' }}
        </v-toolbar-title>

        <template #append>
          <VideoDownloadMenu v-if="videoMedia" :loading="loading" :media="videoMedia" :subtitle-url="subtitleUrl" />

          <v-btn :aria-label="languageStore.t('btnClose')" :icon="mdiClose" @click="close" />
        </template>
      </v-toolbar>

      <!-- No :class here: Plyr puts its own on it, which Vue would take away -->
      <div class="player-row">
        <v-responsive :aspect-ratio="16 / 9" class="player-frame">
          <LazyVideoPlayer
            v-if="open && videoMedia && !onTv && videoMedia.guid !== brokenGuid"
            :key="videoMedia.guid"
            ref="player"
            v-model:fullscreen="fullscreen"
            v-model:transcript="transcript"
            :audio-language="audioLanguage"
            :caption-url="captionUrl"
            :media="videoMedia"
            :poster="poster"
            :subtitle-language="subtitleLanguage"
            :subtitle-url="subtitleUrl"
            @error="brokenGuid = videoMedia.guid"
          />

          <v-img v-else cover height="100%" :src="poster">
            <div v-if="open" class="player-overlay d-flex flex-column align-center justify-center pa-4">
              <LoadFailed v-if="videoMedia ? !onTv : failed" class="load-failed" @retry="onRetry" />

              <v-progress-circular v-else-if="!videoMedia || cast?.loading" indeterminate size="48" />

              <!-- A connected TV is where videos play, and CastBar has the controls -->
              <template v-else>
                <v-icon v-if="cast" :icon="mdiCastConnected" size="56" />

                <v-btn
                  v-else
                  :aria-label="languageStore.t('btnPlay')"
                  color="primary"
                  :disabled="!bestFile"
                  :icon="mdiPlay"
                  :loading="loading"
                  size="x-large"
                  variant="elevated"
                  @click="onPlayOnTv"
                />

                <span v-if="castDeviceName" class="mt-2 text-body-large">{{ castDeviceName }}</span>
              </template>
            </div>
          </v-img>
        </v-responsive>

        <TranscriptPanel
          v-if="transcriptShown"
          class="transcript"
          :current-time="cast?.position ?? playback.position"
          :vtt-url="subtitleUrl"
          @close="transcript = false"
          @seek="onSeek"
        />
      </div>

      <v-card-text v-if="!(transcriptShown && smAndDown)" class="px-3 pb-3 pt-0">
        <v-container class="px-3 pb-3 pt-1">
          <v-row :no-gutters="xs">
            <v-col cols="12" sm="6">
              <LanguageSelect
                class="mt-4"
                :icon="mdiVolumeHigh"
                :items="availableLanguages"
                :label="languageStore.t('btnSearchFilterAudio')"
                :loading="audioLoading"
                :model-value="audioLanguage?.locale"
                @update:model-value="languageStore.videoLanguage = $event"
              />
            </v-col>

            <v-col cols="12" sm="6">
              <LanguageSelect
                class="mt-4"
                :failed="subtitlesFailed"
                :icon="mdiSubtitles"
                :items="availableLanguages"
                :label="languageStore.t('lblSubtitles')"
                :loading="subtitleLoading"
                :message="missingSubtitles && `${missingSubtitles.name} — ${languageStore.t('MsgNoContent')}`"
                :model-value="subtitleLanguage?.locale"
                @retry="retrySubtitles"
                @update:model-value="languageStore.subtitleLanguage = $event"
              />
            </v-col>
          </v-row>
        </v-container>

        <v-card-actions>
          <CastButton
            :loading="loading"
            :subtitle-url="subtitleUrl"
            :video="video"
            :video-media="videoMedia"
          />

          <v-spacer />

          <v-btn
            v-if="!isSideways"
            :color="subtitleUrl ? 'primary' : undefined"
            :disabled="!subtitleUrl && !transcript"
            :loading="subtitleLoading"
            :prepend-icon="transcript ? mdiArrowLeft : mdiScriptTextOutline"
            :variant="transcript ? 'outlined' : 'elevated'"
            @click="transcript = !transcript"
          >
            {{ languageStore.t('transcript') }}
          </v-btn>
        </v-card-actions>
      </v-card-text>
    </v-card>
  </v-dialog>

  <v-snackbar v-model="notFound">{{ languageStore.t('MsgNoContent') }}</v-snackbar>
</template>

<script setup lang="ts">
import { mdiArrowLeft, mdiCastConnected, mdiClose, mdiPlay, mdiScriptTextOutline, mdiSubtitles, mdiVolumeHigh } from '@mdi/js';

const languageStore = useLanguageStore();
const playback = usePlaybackStore();
const route = useRoute();
const router = useRouter();
const { xs, smAndDown, width, height } = useDisplay();
const { castDeviceName, isConnected, castMedia, seekTo: castSeekTo } = useCast();
const {
  lank,
  video,
  isMissing,
  failed,
  retry,
  availableLanguages,
  audioLanguage,
  videoMedia,
  audioLoading,
  captionUrl,
  subtitleLanguage,
  missingSubtitles,
  subtitleUrl,
  subtitleLoading,
  subtitlesFailed,
  retrySubtitles,
} = useMediaItems();

const poster = computed(() => video.value?.images.wss?.lg);
// The files of the last language stay until those of the next one are in
const loading = computed(() => audioLoading.value || subtitleLoading.value);

const player = useTemplateRef('player');
const fullscreen = ref(false);
const transcript = ref(false);
// A phone on its side has room for the video alone
const isSideways = computed(() =>
  smAndDown.value && width.value > height.value && height.value - width.value * 9 / 16 < 250);
const transcriptShown = computed(() => transcript.value && !isSideways.value);

/** The file set that stopped with an error */
const brokenGuid = ref('');
function onRetry() {
  brokenGuid.value = '';
  retry();
}

const open = computed(() => !!route.params.videoId);
let closing = false;
function close() {
  // Going back takes a moment, in which a second Escape would leave the catalog
  // too. In fullscreen Escape only ends that
  if (closing || fullscreen.value) {
    return;
  }
  closing = true;
  if (history.state.back) {
    router.back();
  }
  else {
    router.replace(`/${languageStore.siteLanguage}`);
  }
}
// Vuetify gives the focus back only to a button of the dialog itself
const opener = shallowRef<HTMLElement | null>(null);
watch(open, isOpen => {
  closing = false;
  transcript.value = false;
  brokenGuid.value = '';
  if (isOpen) {
    opener.value = document.activeElement as HTMLElement | null;
  }
});

const notFound = ref(false);
watch(() => open.value && isMissing.value, missing => {
  if (missing) {
    notFound.value = true;
    close();
  }
});

// The TV may play another video than the one shown here
const cast = computed(() => (playback.cast?.videoKey === lank.value ? playback.cast : null));
// A session that turns up while a video plays here (a rejoin, a cast from
// another tab) does not take that video away
const keepLocal = ref(false);
const onTv = computed(() => !!cast.value || (isConnected.value && !keepLocal.value));
watch(isConnected, connected => {
  keepLocal.value = connected && player.value?.video?.paused === false;
});
watch(lank, () => {
  playback.position = 0;
  keepLocal.value = false;
});
watch(cast, (now, was) => {
  if (now) {
    keepLocal.value = false;
  }
  // The local player takes over where the TV was, unless the TV went on to another video
  else if (was && !playback.cast) {
    const finished = was.duration > 0 && was.position >= was.duration - 3;
    playback.position = finished ? 0 : was.position;
  }
});

const bestFile = computed(() => videoMedia.value && downloadableFiles(videoMedia.value)[0]);
function onPlayOnTv() {
  if (bestFile.value && video.value) {
    castMedia(bestFile.value.progressiveDownloadURL, video.value, subtitleUrl.value);
  }
}

function onSeek(seconds: number) {
  if (cast.value) {
    castSeekTo(seconds);
    return;
  }
  // Also where the TV starts, when nothing plays yet
  playback.position = seconds;
  if (player.value?.video) {
    player.value.video.currentTime = seconds;
  }
}
</script>

<style scoped>
.dialog-title {
  user-select: none;
}
/* The height of CastBar on a phone, where it lies over the dialog */
.above-cast-bar {
  --cast-bar: 116px;
  padding-bottom: var(--cast-bar);
}
.player-row {
  display: flex;
  flex-direction: column;
}
.player-frame {
  flex-grow: 0;
  background: #000;
}
.player-overlay {
  height: 100%;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
}
.load-failed {
  flex: none;
  background: rgb(var(--v-theme-surface));
}
.transcript {
  flex: 1;
  min-height: 0;
  background: rgb(var(--v-theme-surface));
}
.transcript-below .player-row {
  flex: 1;
  min-height: 0;
}
/* The transcript is as high as the video, however long it is */
.transcript-beside .player-row {
  padding-right: 340px;
}
.transcript-beside .player-row:not(.plyr--fullscreen-fallback) {
  position: relative;
}
.transcript-beside .transcript {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 340px;
}
.fullscreen .player-frame {
  flex-grow: 1;
}
.fullscreen :deep(.v-responsive__sizer) {
  padding-bottom: 0 !important;
}
/* Vuetify cuts the last pixel off a message of two lines */
.v-card-text :deep(.v-messages__message) {
  line-height: 1.2;
}
</style>
