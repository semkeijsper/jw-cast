<template>
  <v-menu location="top" transition="slide-y-reverse-transition">
    <template #activator="{ props: menuProps }">
      <v-btn
        v-bind="menuProps"
        class="mr-2"
        color="primary"
        :disabled="!isAvailable || !video || !videoMedia"
        :loading="loading || isAwaitingDevice"
        :prepend-icon="mdiCast"
        variant="elevated"
      >
        {{ languageStore.t('lblCast') }}
      </v-btn>
    </template>

    <v-list v-if="video && videoMedia">
      <v-list-item
        v-for="file in downloadableFiles(videoMedia).reverse()"
        :key="file.checksum"
        :prepend-icon="mdiCast"
        :title="file.label"
        @click="castMedia(file.progressiveDownloadURL, video, subtitleUrl)"
      />
    </v-list>
  </v-menu>
</template>

<script setup lang="ts">
import type { Video } from '~/common/types';
import { mdiCast } from '@mdi/js';

defineProps<{
  /** In the site language, for the title on the TV */
  video: Video | null;
  /** In the audio language, for the files */
  videoMedia: Video | null;
  loading: boolean;
  subtitleUrl: string | null;
}>();

const languageStore = useLanguageStore();
const { isAvailable, isAwaitingDevice, castMedia } = useCast();
</script>
