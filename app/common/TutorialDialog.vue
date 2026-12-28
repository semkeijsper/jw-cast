<template>
  <v-dialog v-model="dialog" :fullscreen="xs" max-width="560px" scrollable>
    <template #activator="{ props: button }">
      <v-btn v-bind="button" :aria-label="buttonText" :prepend-icon="mdiBookOpenBlankVariant">
        <span v-if="!xs">{{ buttonText }}</span>
      </v-btn>
    </template>

    <v-card>
      <v-toolbar color="primary" density="compact" :title="languageStore.t('tutorialTitle')">
        <template #append>
          <v-btn :aria-label="languageStore.t('btnClose')" :icon="mdiClose" @click="dialog = false" />
        </template>
      </v-toolbar>

      <!-- With the focus on the text, the arrow keys scroll it -->
      <v-card-text tabindex="0">
        <div v-for="step in steps" :key="step.title" class="d-flex ga-4 py-3">
          <v-icon color="primary" :icon="step.icon" size="32" />

          <div>
            <h3 class="text-title-medium mb-1">{{ step.title }}</h3>
            <p class="text-body-large">{{ step.body }}</p>
          </div>
        </div>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { mdiBookOpenBlankVariant, mdiClose } from '@mdi/js';
import { tutorialSteps } from '~/config/tutorialSteps';
import { uiStrings } from '~/config/uiStrings';

const languageStore = useLanguageStore();
const { xs } = useDisplay();

const dialog = ref(false);

// jw.org's own text for this is another phrase, so ours goes first
const buttonText = computed(() =>
  uiStrings[languageStore.siteLanguage]?.guide ?? languageStore.translations.lnkHelpView ?? uiStrings.en!.guide!);

const steps = computed(() => tutorialSteps[languageStore.siteLanguage] ?? tutorialSteps.en!);
</script>
