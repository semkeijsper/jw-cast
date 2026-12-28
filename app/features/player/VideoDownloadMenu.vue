<template>
  <v-menu location="bottom end" transition="slide-y-transition">
    <template #activator="{ props: menuProps }">
      <v-btn :aria-label="languageStore.t('btnDownload')" :icon="mdiDownload" :loading="loading" v-bind="menuProps" />
    </template>

    <v-list>
      <v-list-subheader>{{ languageStore.t('btnDownload') }}</v-list-subheader>

      <v-list-item
        v-for="file in downloadableFiles(media).reverse()"
        :key="file.checksum"
        :href="file.progressiveDownloadURL"
        :prepend-icon="mdiDownload"
        :title="`${file.label} (${Math.floor(file.filesize / 1048576)} MB)`"
      />

      <v-divider class="my-1" />

      <v-list-item
        :disabled="!subtitleUrl"
        :href="subtitleUrl ?? undefined"
        :prepend-icon="mdiDownload"
        :title="`${languageStore.t('hdgSubtitles')} (.vtt)`"
      />

      <v-divider class="my-1" />

      <v-list-item
        :href="`https://www.jw.org/finder?locale=${languageStore.siteLanguage}&category=${media.primaryCategory}&lank=${media.languageAgnosticNaturalKey}`"
        :prepend-icon="mdiOpenInNew"
        target="_blank"
        :title="languageStore.t('lnkHome')"
      />
    </v-list>
  </v-menu>
</template>

<script setup lang="ts">
import type { Video } from '~/common/types';
import { mdiDownload, mdiOpenInNew } from '@mdi/js';

defineProps<{
  media: Video;
  subtitleUrl: string | null;
  loading: boolean;
}>();

const languageStore = useLanguageStore();
</script>
