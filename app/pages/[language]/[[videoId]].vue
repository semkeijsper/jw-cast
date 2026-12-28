<template>
  <v-container>
    <!-- The zero-width character keeps the height while the title loads -->
    <h1 class="text-display-medium font-weight-bold mt-3">
      {{ languageStore.translations.hdgVideos || '\u200D' }}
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

    <v-divider />

    <LoadFailed v-if="languageStore.failed || failed" class="mt-6" @retry="retry" />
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
import { htmlLangOf, seoFor, SITE_URL } from '~/config/seoMeta';

// One page for every language and video: with a page per address, opening a
// video would build the catalog again
definePageMeta({ key: 'catalog' });

const languageStore = useLanguageStore();
const route = useRoute();
const router = useRouter();

const { categories, isEmpty, failed, retry: retryCatalog } = useCatalog();
function retry() {
  languageStore.retry();
  retryCatalog();
}

watch(() => languageStore.isUnknown, unknown => {
  if (unknown) {
    router.replace({ params: { ...route.params, language: 'en' } });
  }
}, { immediate: true });

// Keeps title/meta in sync on client-side language switches; the prerendered
// shells carry the same values for crawlers (build/prerender-seo.ts)
const seo = computed(() => seoFor(languageStore.siteLanguage));
const url = computed(() => `${SITE_URL}/${languageStore.siteLanguage}`);

useHead({
  title: () => seo.value.title,
  htmlAttrs: { lang: () => htmlLangOf(languageStore.siteLanguage) },
  meta: [
    { name: 'description', content: () => seo.value.description },
    { property: 'og:title', content: () => seo.value.title },
    { property: 'og:description', content: () => seo.value.description },
    { property: 'og:url', content: url },
  ],
  link: [{ rel: 'canonical', href: url }],
});
</script>
