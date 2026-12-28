<template>
  <v-dialog v-model="dialog" :fullscreen="xs" max-width="560px">
    <template #activator="{ props: button }">
      <v-btn v-bind="button" :aria-label="buttonText" :prepend-icon="mdiBookOpenBlankVariant">
        <span v-if="!xs">{{ buttonText }}</span>
      </v-btn>
    </template>

    <v-card>
      <v-toolbar color="primary" density="compact">
        <v-toolbar-title>{{ languageStore.t('tutorialTitle') }}</v-toolbar-title>

        <template #append>
          <v-btn :aria-label="languageStore.t('btnClose')" :icon="mdiClose" @click="dialog = false" />
        </template>
      </v-toolbar>

      <v-window v-model="step" class="pt-6">
        <v-window-item v-for="(item, i) in steps" :key="i" :value="i">
          <v-card-text class="text-center pb-2">
            <v-icon class="mb-4" color="primary" size="64">{{ item.icon }}</v-icon>
            <h3 class="text-title-large mb-2">{{ item.title }}</h3>
            <p class="text-body-large">{{ item.body }}</p>
          </v-card-text>
        </v-window-item>
      </v-window>

      <div class="d-flex justify-center py-2">
        <span
          v-for="(_, i) in steps"
          :key="i"
          class="dot mx-1"
          :class="{ 'dot--active': i === step }"
        />
      </div>

      <v-card-actions class="px-4 pb-4">
        <v-btn :disabled="step === 0" :prepend-icon="mdiChevronLeft" @click="step--">
          {{ languageStore.t('btnBack') }}
        </v-btn>

        <v-btn
          :href="FEEDBACK_URL"
          :prepend-icon="mdiCommentQuoteOutline"
          rel="noopener"
          size="small"
          target="_blank"
        >
          {{ languageStore.t('feedback') }}
        </v-btn>

        <v-spacer />

        <v-btn
          :append-icon="mdiChevronRight"
          color="primary"
          variant="flat"
          @click="onNext"
        >
          {{ isLast ? languageStore.t('btnDone') : languageStore.t('btnNext') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { mdiBookOpenBlankVariant, mdiChevronLeft, mdiChevronRight, mdiClose, mdiCommentQuoteOutline } from '@mdi/js';
import { FEEDBACK_URL } from '~/config/links';
import { tutorialSteps } from '~/config/tutorialSteps';
import { uiStrings } from '~/config/uiStrings';

const languageStore = useLanguageStore();
const { xs } = useDisplay();

const dialog = ref(false);
const step = ref(0);

// jw.org's own text for this is another phrase, so ours goes first
const buttonText = computed(() =>
  uiStrings[languageStore.siteLanguage]?.guide ?? languageStore.translations.lnkHelpView ?? uiStrings.en!.guide!);

const steps = computed(() => tutorialSteps[languageStore.siteLanguage] ?? tutorialSteps.en!);
const isLast = computed(() => step.value >= steps.value.length - 1);

watch(dialog, open => {
  if (open) {
    step.value = 0;
  }
});

function onNext() {
  if (isLast.value) {
    dialog.value = false;
  }
  else {
    step.value++;
  }
}
</script>

<style scoped>
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgb(var(--v-theme-on-surface));
  opacity: 0.25;
  transition: opacity 0.2s;
}

.dot--active {
  opacity: 0.9;
}
</style>
