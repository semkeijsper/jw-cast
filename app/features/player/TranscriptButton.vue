<template>
  <v-btn
    class="ml-2"
    :color="subtitleUrl ? 'primary' : undefined"
    :disabled="subtitleUrl === null"
    :loading="loading"
    :prepend-icon="uiStore.transcriptPanel ? mdiArrowLeft : mdiScriptTextOutline"
    :variant="uiStore.transcriptPanel ? 'outlined' : 'elevated'"
    @click="uiStore.setTranscriptPanel(!uiStore.transcriptPanel)"
  >
    {{ languageStore.t('transcript') }}
  </v-btn>
</template>

<script setup lang="ts">
import { mdiArrowLeft, mdiScriptTextOutline } from '@mdi/js';

defineProps<{
  loading: boolean;
  subtitleUrl: string | null;
}>();

const languageStore = useLanguageStore();
const uiStore = useUiStore();
</script>
