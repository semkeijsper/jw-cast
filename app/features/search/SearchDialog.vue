<template>
  <v-dialog
    v-model="dialog"
    :aria-label="languageStore.t('lnkSearch')"
    class="search"
    :close-on-back="false"
    :fullscreen="smAndDown"
    max-width="1100px"
    scrollable
    transition="dialog-bottom-transition"
  >
    <template #activator="{ props: button }">
      <v-btn
        v-bind="button"
        :aria-label="languageStore.t('lnkSearch')"
        :disabled="!languageStore.siteCode"
        :icon="xs && mdiMagnify"
        :prepend-icon="mdiMagnify"
        :text="languageStore.t('lnkSearch')"
      />
    </template>

    <v-card :height="query && !smAndDown ? 720 : undefined">
      <v-toolbar color="primary">
        <v-text-field
          v-model="text"
          autocomplete="off"
          autofocus
          class="ml-4 mr-1"
          clearable
          :placeholder="languageStore.t('searchPlaceholder')"
          :prepend-inner-icon="mdiMagnify"
          single-line
          @keydown.enter="onEnter"
        />

        <template #append>
          <v-btn :aria-label="languageStore.t('btnClose')" :icon="mdiClose" @click="dialog = false" />
        </template>
      </v-toolbar>

      <div
        v-if="!link && firstPage?.sorts.length"
        class="d-flex flex-wrap align-center justify-space-between ga-2 px-4 py-2"
      >
        <span class="text-body-medium text-medium-emphasis">{{ count }}</span>

        <!-- It has a text field inside, which opens the keyboard of a TV on the way to the results -->
        <v-select
          v-if="!tv"
          v-model="sort"
          class="flex-grow-0"
          item-title="label"
          :item-value="sortKeyOf"
          :items="firstPage.sorts"
          :prepend-icon="mdiSort"
          width="250"
        />
      </div>

      <template v-if="query && languageStore.siteCode">
        <v-divider />

        <!-- The key starts the list over, at the top -->
        <v-infinite-scroll
          :key="`${sort} ${query}`"
          ref="list"
          class="flex-grow-1 pa-4"
          color="primary"
          tabindex="0"
          @load="load"
        >
          <v-row class="flex-grow-0">
            <v-col
              v-for="result in results"
              :key="result.lank"
              cols="12"
              lg="4"
              sm="6"
            >
              <VideoCard :lank="result.lank" :src="result.image.url" :title="result.title" />
            </v-col>
          </v-row>

          <template #empty>
            <div v-if="results.length === 0" class="message">{{ message }}</div>
          </template>

          <template #error="{ props: button }">
            <LoadFailed @retry="button.onClick" />
          </template>
        </v-infinite-scroll>
      </template>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import type { SearchPage } from '~/features/search/types';
import { mdiClose, mdiMagnify, mdiSort } from '@mdi/js';

const { tv } = defineProps<{ tv?: boolean }>();

const languageStore = useLanguageStore();
const router = useRouter();
const { smAndDown, xs } = useDisplay();

const dialog = useBackDialog('search');
const text = ref<string | null>('');
const query = ref('');
const sort = ref('rel');
const link = computed(() => parseVideoLink(query.value));

watch(text, (value, _, onCleanup) => {
  const timer = setTimeout(() => {
    query.value = value?.trim() ?? '';
  }, value ? 400 : 0);
  onCleanup(() => clearTimeout(timer));
});
watch(() => languageStore.siteLanguage, () => {
  text.value = '';
});

// A new array per search: a late answer ends up in the array of its own search
const pages = ref<SearchPage[]>([]);
watch([query, sort], () => {
  pages.value = [];
});

// Keeps the sort menu in place while the next search loads
const firstPage = computed<SearchPage | undefined>(previous => pages.value[0] ?? (query.value ? previous : undefined));
// jw.org lists whole categories between the videos, and can repeat a video on the next page
const results = computed(() => {
  const videos = pages.value.flatMap(page => page.results).filter(r => r.subtype !== 'videoCategory');
  return [...new Map(videos.map(video => [video.lank, video])).values()];
});

// The keyboard of a TV covers the results for as long as the field has the
// focus, so the list takes it until there is a first result
const list = useTemplateRef('list');
async function onEnter() {
  query.value = text.value?.trim() ?? '';
  await nextTick();
  if (tv && list.value) {
    list.value.$el.focus();
    focusFirst();
  }
}
function focusFirst() {
  if (tv && list.value && document.activeElement === list.value.$el) {
    list.value.$el.querySelector('.video-card')?.focus();
  }
}
watch(results, focusFirst, { flush: 'post' });

const count = computed(() => results.value.length > 0
  ? languageStore.t('searchResultsCountText')
    .replace('%1$s', String(results.value.length))
    .replace('%2$s', String(firstPage.value!.insight.total.value))
  : '');

const message = computed(() => {
  if (link.value) {
    return languageStore.t('MsgNoContent');
  }
  return pages.value[0]?.messages.map(m => plainText(m.message)).join('\n') || languageStore.t('noSearchResultsText');
});

async function load({ done }: { done: (status: 'ok' | 'empty' | 'error') => void }) {
  const search = pages.value;
  try {
    if (link.value) {
      const params = await findVideo(link.value);
      if (!params) {
        done('empty');
      }
      else if (search === pages.value) {
        text.value = '';
        router.push({ params });
      }
      return;
    }
    const index = search.length;
    const page = await fetchSearch(languageStore.siteCode!, query.value, sort.value, index * PAGE_SIZE);
    search[index] = page;
    done(page.results.length < PAGE_SIZE ? 'empty' : 'ok');
  }
  catch {
    done('error');
  }
}

// Some videos exist in neither the site language nor English, so the language
// of the link goes last
async function findVideo({ lank, language }: VideoLink) {
  const { siteCode, siteLanguage, languages } = languageStore;
  const linked = languages.find(l => l.code === language || l.locale === language);
  for (const [code, locale] of [[siteCode, siteLanguage], ['E', siteLanguage], [linked?.code, linked?.locale]]) {
    if (code && await fetchVideo(code, lank)) {
      return { language: locale, videoId: lank };
    }
  }
}
</script>

<style scoped>
/* Keeps the field in place when results appear below it */
.search {
  align-items: flex-start;
}
.message {
  white-space: pre-line;
}
</style>
