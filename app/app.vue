<template>
  <v-app>
    <v-app-bar color="primary" elevation="2" :height="xs ? 56 : 64">
      <v-app-bar-title>JW Cast</v-app-bar-title>

      <template #append>
        <template v-if="languageStore.translations.lnkSearch">
          <v-btn v-if="!xs" :prepend-icon="mdiMagnify" @click="uiStore.setSearchDialog(true)">
            {{ languageStore.t('lnkSearch') }}
          </v-btn>

          <v-btn
            v-else
            :aria-label="languageStore.t('lnkSearch')"
            :icon="mdiMagnify"
            @click="uiStore.setSearchDialog(true)"
          />
        </template>

        <v-btn
          :aria-label="guideButtonText"
          :prepend-icon="mdiBookOpenBlankVariant"
          @click="uiStore.setTutorialDialog(true)"
        >
          <span v-if="!xs">{{ guideButtonText }}</span>
        </v-btn>
      </template>
    </v-app-bar>

    <v-main scrollable>
      <NuxtPage />
      <AppFooter />
    </v-main>

    <CastBar />
    <CastErrorSnackbar />
    <CastDebugPanel />

    <SearchDialog />
    <VideoDialog />
    <GetNotifiedDialog />
    <TutorialDialog />
  </v-app>
</template>

<script setup lang="ts">
import { mdiBookOpenBlankVariant, mdiMagnify } from '@mdi/js';
import { uiStrings } from '~/config/uiStrings';

const languageStore = useLanguageStore();
const uiStore = useUiStore();
const { xs } = useDisplay();
const { initCast } = useCast();

onMounted(initCast);

// Local dict first for nl/en (jw.org's lnkHelpView is a different phrase),
// API translation for other locales, English as the last resort
const guideButtonText = computed(
  () => uiStrings[languageStore.siteLanguage]?.guide ?? languageStore.translations.lnkHelpView ?? uiStrings.en!.guide!,
);
</script>
