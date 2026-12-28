<template>
  <v-alert type="error" variant="tonal">
    <div class="d-flex align-center justify-space-between flex-wrap ga-2">
      <span>{{ languageStore.t('loadFailed') }}</span>

      <v-btn color="error" variant="outlined" @click="emit('retry')">
        {{ languageStore.t('retry') }}
      </v-btn>
    </div>
  </v-alert>
</template>

<script setup lang="ts">
const emit = defineEmits<{ retry: [] }>();

const languageStore = useLanguageStore();
</script>
