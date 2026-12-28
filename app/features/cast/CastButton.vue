<template>
  <v-menu location="top" transition="slide-y-reverse-transition">
    <template #activator="{ props: menuProps }">
      <v-tooltip location="right" :text="tooltipText">
        <template #activator="{ props: tooltipProps }">
          <v-btn
            class="mr-2"
            color="primary"
            :disabled="!castAvailable || !videoMedia"
            :loading="loading || isAwaitingDevice"
            :prepend-icon="mdiCast"
            variant="elevated"
            v-bind="{ ...menuProps, ...tooltipProps }"
          >
            {{ languageStore.t('btnPlay') }}
          </v-btn>
        </template>
      </v-tooltip>
    </template>

    <v-list v-if="videoMedia">
      <v-list-subheader>{{ languageStore.t('chromecast') }}</v-list-subheader>

      <v-list-item
        v-for="file in downloadableFiles(videoMedia).reverse()"
        :key="file.checksum"
        :prepend-icon="mdiCast"
        :title="file.label"
        @click="onSelectFile(file)"
      />
    </v-list>
  </v-menu>
</template>

<script setup lang="ts">
import type { MediaFile, Video } from '~/common/types';
import { mdiCast } from '@mdi/js';

const props = defineProps<{
  /** In the site language, for the title on the TV */
  video: Video | null;
  /** In the audio language, for the files */
  videoMedia: Video | null;
  loading: boolean;
  subtitleUrl: string | null;
}>();

const languageStore = useLanguageStore();
const { isAvailable: castAvailable, isAwaitingDevice, castMedia } = useCast();

const tooltipText = computed(() =>
  props.subtitleUrl
    ? languageStore.t('btnPlayWithSubtitles')
    : languageStore.t('btnPlayWithoutSubtitles'),
);

function onSelectFile(file: MediaFile) {
  if (props.video) {
    castLog('quality picked', file.label);
    castMedia(file.progressiveDownloadURL, props.video, props.subtitleUrl);
  }
}
</script>
