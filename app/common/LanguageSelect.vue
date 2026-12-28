<template>
  <v-autocomplete
    v-model="model"
    :aria-label="label"
    :item-title="languageLabel"
    item-value="locale"
    :items="items"
    :messages="message ?? []"
    :prepend-icon="icon"
  />
</template>

<script setup lang="ts">
import type { Language } from '~/common/types';

defineProps<{
  items: Language[];
  icon: string;
  /** For screen readers; the icon shows it to everyone else */
  label: string;
  /** Shown under the field */
  message?: string;
}>();

const model = defineModel<string>({ required: true });
</script>
