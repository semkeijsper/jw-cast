<template>
  <v-btn
    class="ml-2"
    :color="subtitleUrl ? 'primary' : undefined"
    :disabled="subtitleUrl === null"
    :loading="loading"
    :prepend-icon="isOpen ? mdiArrowLeft : mdiScriptTextOutline"
    :variant="isOpen ? 'outlined' : 'elevated'"
    @click="state = isOpen ? 'closed' : 'open'"
  >
    {{ languageStore.t('transcript') }}
  </v-btn>
</template>

<script setup lang="ts">
import type { TranscriptState } from '~/features/player/transcript';
import { mdiArrowLeft, mdiScriptTextOutline } from '@mdi/js';

defineProps<{
  loading: boolean;
  subtitleUrl: string | null;
}>();

const state = defineModel<TranscriptState>({ required: true });
const isOpen = computed(() => state.value !== 'closed');

const languageStore = useLanguageStore();
</script>
