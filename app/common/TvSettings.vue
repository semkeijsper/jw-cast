<template>
  <v-btn :prepend-icon="mdiCog" :text="languageStore.t('lblSettings')" @click="menu = ''" />
  <TvMenu v-model="menu" :items="items" name="settings" />
</template>

<script setup lang="ts">
import type { TvMenuItem } from '~/common/tvMenu';
import { mdiCog, mdiTelevisionOff, mdiTranslate } from '@mdi/js';

const languageStore = useLanguageStore();
const router = useRouter();

const menu = ref<string>();
const items = computed<TvMenuItem[]>(() => [
  {
    key: 'site',
    icon: mdiTranslate,
    title: languageStore.t('lnkLanguage'),
    value: languageStore.siteLanguage,
    options: languageOptions(languageStore.languages, [languageStore.siteLanguage, 'en', 'nl']),
    leaves: true,
    onSelect: locale => router.replace(`/tv/${locale}`),
  },
  ...languageItems(languageStore.languages, languageStore.preferredAudio, languageStore.preferredSubtitles),
  {
    key: 'leave',
    icon: mdiTelevisionOff,
    title: languageStore.t('leaveTvMode'),
    leaves: true,
    onSelect: () => router.push(`/${languageStore.siteLanguage}`),
  },
]);
</script>
