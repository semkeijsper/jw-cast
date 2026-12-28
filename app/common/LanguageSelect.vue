<template>
  <!-- A new field after each pick: the old one would get its focus back, which
       keeps the text of the pick in it and the keyboard of a phone open -->
  <v-autocomplete
    :key="model"
    :aria-label="label"
    :error="failed"
    :item-title="languageLabel"
    item-value="locale"
    :items="items"
    :messages="(failed ? languageStore.t('loadFailed') : message) ?? []"
    :model-value="model"
    :prepend-icon="icon"
    @focusin="onFocus"
    @update:model-value="onSelect"
  >
    <template #no-data>
      <div class="px-4 py-2">{{ languageStore.t('noSearchResultsText') }}</div>
    </template>

    <template v-if="failed" #append>
      <v-btn :aria-label="languageStore.t('retry')" density="comfortable" :icon="mdiRefresh" @click="emit('retry')" />
    </template>
  </v-autocomplete>
</template>

<script setup lang="ts">
import type { Language } from '~/common/types';
import { mdiRefresh } from '@mdi/js';

defineProps<{
  items: Language[];
  icon: string;
  /** For screen readers; the icon shows it to everyone else */
  label: string;
  /** Shown under the field */
  message?: string;
  /** Shows an error with a retry button */
  failed?: boolean;
}>();

const emit = defineEmits<{ retry: [] }>();

const languageStore = useLanguageStore();
const model = defineModel<string>();

// Vuetify puts the last choice in the field as text, and typing has to replace
// it. A frame later, because a click puts the cursor somewhere first. Not when
// the focus comes back from the list, because the text is a search then
function onFocus({ target, relatedTarget }: FocusEvent) {
  if (!(relatedTarget as Element | null)?.closest('.v-autocomplete__content')) {
    requestAnimationFrame(() => (target as HTMLInputElement).select());
  }
}

// Emptying the text field gives null; the last choice stays then
function onSelect(locale: string | null) {
  if (locale) {
    model.value = locale;
  }
}
</script>
