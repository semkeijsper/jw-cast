<template>
  <v-snackbar
    v-model="visible"
    color="error"
    location="top"
    :timeout="6000"
  >
    {{ languageStore.t('castFailed') }}

    <template #actions>
      <v-btn :aria-label="languageStore.t('btnClose')" :icon="mdiClose" @click="clearCastError" />
    </template>
  </v-snackbar>
</template>

<script setup lang="ts">
import { mdiClose } from '@mdi/js';

const languageStore = useLanguageStore();
const { castError, clearCastError } = useCast();

const visible = computed({
  get: () => castError.value !== null,
  set: v => {
    if (!v) {
      clearCastError();
    }
  },
});
</script>
