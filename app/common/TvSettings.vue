<template>
  <v-btn :prepend-icon="mdiCog" :text="languageStore.t('lblSettings')" @click="menu = ''" />
  <TvMenu v-model="menu" :items="items" />
</template>

<script setup lang="ts">
import type { TvMenuItem } from '~/common/tvMenu';
import { mdiCog, mdiSubtitles, mdiTelevisionOff, mdiTranslate, mdiVolumeHigh } from '@mdi/js';

const languageStore = useLanguageStore();
const router = useRouter();

const menu = ref<string>();

const languages = computed(() => languageOptions(
  languageStore.languages,
  [languageStore.siteLanguage, languageStore.preferredAudio, languageStore.preferredSubtitles, 'en', 'nl'],
));
const items = computed<TvMenuItem[]>(() => [
  {
    key: 'site',
    icon: mdiTranslate,
    title: languageStore.t('lnkLanguage'),
    value: languageStore.siteLanguage,
    options: languages.value,
    onSelect: locale => router.replace(`/tv/${locale}`),
  },
  {
    key: 'audio',
    icon: mdiVolumeHigh,
    title: languageStore.t('btnSearchFilterAudio'),
    value: languageStore.preferredAudio,
    options: languages.value,
    onSelect: locale => {
      languageStore.videoLanguage = locale;
    },
  },
  {
    key: 'subtitles',
    icon: mdiSubtitles,
    title: languageStore.t('lblSubtitles'),
    value: languageStore.preferredSubtitles,
    options: languages.value,
    onSelect: locale => {
      languageStore.subtitleLanguage = locale;
    },
  },
  {
    key: 'leave',
    icon: mdiTelevisionOff,
    title: languageStore.t('leaveTvMode'),
    onSelect: () => router.push(`/${languageStore.siteLanguage}`),
  },
]);
</script>
