<template>
  <v-container>
    <!-- The zero-width character keeps the height while the title loads -->
    <h1 class="text-display-medium font-weight-bold mt-3">
      {{ languageStore.t('hdgVideos') || '\u200D' }}
    </h1>

    <v-row class="mt-4 mb-8">
      <v-col cols="12" lg="4" sm="6">
        <LanguageSelect
          :icon="mdiTranslate"
          :items="languageStore.languages"
          :label="languageStore.t('lnkLanguage')"
          :model-value="languageStore.siteLanguage"
          @update:model-value="router.push(`/${$event}`)"
        />
      </v-col>
    </v-row>

    <v-progress-linear v-if="isLoading" class="loading" color="primary" indeterminate />
    <v-divider v-else />

    <LoadFailed v-if="failed" class="mt-6" @retry="retry" />
    <p v-else-if="isEmpty" class="mt-6">{{ languageStore.t('MsgNoContent') }}</p>

    <template v-for="(category, i) in categories" :key="category.key">
      <v-divider v-if="i > 0" class="mt-8" />

      <VideoCategory :category="category" :grid="category.key === 'LatestVideos'">
        <WhatsAppButton v-if="category.key === 'LatestVideos'" />
      </VideoCategory>
    </template>
  </v-container>
</template>

<script setup lang="ts">
import { mdiTranslate } from '@mdi/js';

// One page for every language and video: with a page per address, opening a
// video would build the catalog again
definePageMeta({ key: 'catalog' });

const languageStore = useLanguageStore();
const router = useRouter();

const { categories, isLoading, isEmpty, failed, retry } = useCatalog();
</script>

<style scoped>
/* As high as the line that it replaces, so that nothing moves */
.loading {
  margin-bottom: -3px;
}
</style>
