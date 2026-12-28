<template>
  <v-container>
    <PageSection class="mt-3">
      <!-- Page title — zero-width space keeps layout stable while loading -->
      <span class="text-display-medium font-weight-bold">
        {{ languageStore.translations.hdgVideos || '\u200D' }}
      </span>

      <v-row>
        <v-col cols="12" lg="4" sm="6">
          <LanguageSelect
            class="mt-4"
            :icon="mdiTranslate"
            :items="languageStore.languages"
            :label="languageStore.t('lnkLanguage')"
            :model-value="languageStore.siteLanguage"
            @update:model-value="router.push(`/${$event}`)"
          />
        </v-col>
      </v-row>

      <v-divider class="mt-8" />
    </PageSection>

    <PageSection v-if="languageStore.failed || catalog.error.value">
      <LoadFailed @retry="retry" />
    </PageSection>

    <PageSection v-else-if="categories?.length === 0">
      {{ languageStore.t('MsgNoContent') }}
    </PageSection>

    <VideoCategory
      v-for="(category, i) in categories"
      :key="category.key"
      :category="category"
      :divider="i < categories!.length - 1"
      :grid="category.key === 'LatestVideos'"
    >
      <GetNotifiedDialog v-if="category.key === 'LatestVideos'" />
    </VideoCategory>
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

const catalog = useCatalog();
const categories = catalog.data;

function retry() {
  languageStore.retry();
  if (catalog.error.value) {
    catalog.refresh();
  }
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
