<template>
  <!-- Vuetify cancels a Back from the options, which goes to the list of items instead -->
  <v-dialog
    :aria-label="title"
    class="tv-menu"
    :close-on-back="cameFromList"
    :model-value="open !== undefined"
    transition="fade-transition"
    @after-enter="focusChosen"
    @after-leave="focusOpener"
    @update:model-value="goBack"
  >
    <div ref="panel" class="tv-menu__panel" @keydown="onKeydown">
      <h2 class="tv-menu__title">{{ title }}</h2>
      <!-- Left and right go from letter to letter, from the option that has the focus -->
      <div v-if="hasLetters" class="tv-menu__letters" @mousedown.prevent>
        <button :aria-label="languageStore.t('btnPrevious')" tabindex="-1" type="button" @click="jump(-1)">
          <v-icon :icon="mdiMenuLeft" />
        </button>
        A–Z
        <button :aria-label="languageStore.t('btnNext')" tabindex="-1" type="button" @click="jump(1)">
          <v-icon :icon="mdiMenuRight" />
        </button>
      </div>

      <div v-if="item" ref="list" class="tv-menu__list" role="listbox">
        <button
          v-for="option in item.options"
          :key="option.value"
          :aria-selected="option.value === item.value"
          class="tv-menu__option"
          role="option"
          type="button"
          @click="select(item, option.value)"
        >
          <span class="tv-menu__check"><v-icon v-if="option.value === item.value" :icon="mdiCheck" /></span>
          {{ option.title }}
        </button>
      </div>

      <div v-else class="tv-menu__list">
        <button
          v-for="entry in items"
          :key="entry.key"
          :aria-selected="entry.key === last"
          class="tv-menu__option"
          type="button"
          @click="entry.options ? openItem(entry.key) : select(entry, '')"
        >
          <v-icon :icon="entry.icon" />

          <span>
            {{ entry.title }}
            <span v-if="entry.options" class="tv-menu__value">
              {{ entry.options.find(option => option.value === entry.value)?.title }}
            </span>
          </span>
        </button>
      </div>
    </div>
  </v-dialog>
</template>

<script setup lang="ts">
import type { TvMenuItem } from '~/common/tvMenu';
import { mdiCheck, mdiMenuLeft, mdiMenuRight } from '@mdi/js';

const props = defineProps<{
  items: TvMenuItem[];
  /** For the history of the browser */
  name: string;
}>();

/** The key of the item whose options are shown, '' for the list of items, undefined when closed */
const open = defineModel<string>();

const languageStore = useLanguageStore();
const router = useRouter();

const item = computed(() => props.items.find(({ key }) => key === open.value));
const title = computed(() => item.value?.title ?? languageStore.t('lblSettings'));
const hasLetters = computed(() => (item.value?.options?.length ?? 0) > 30);

const dialog = useBackDialog(props.name);
watch(dialog, isOpen => {
  open.value = isOpen ? open.value ?? '' : undefined;
});

// The item that the list of items goes back to
const last = ref<string>();
let opener: HTMLElement | null = null;
const cameFromList = computed(() => !!item.value && !!last.value);
watch(open, (now, before) => {
  dialog.value = now !== undefined;
  if (before === undefined) {
    opener = document.activeElement as HTMLElement | null;
  }
  if (now === undefined) {
    last.value = undefined;
  }
});
function focusOpener() {
  opener?.focus();
}
function openItem(key: string) {
  last.value = key;
  open.value = key;
}
function goBack() {
  open.value = cameFromList.value ? '' : undefined;
}
function select({ leaves, onSelect }: TvMenuItem, value: string) {
  if (leaves) {
    open.value = undefined;
    afterNavigation(router, () => onSelect(value));
  }
  else {
    onSelect(value);
    goBack();
  }
}

const panel = useTemplateRef('panel');
const list = useTemplateRef('list');
function focus(button?: HTMLElement | null) {
  button?.focus({ preventScroll: true });
  button?.scrollIntoView({ block: 'center' });
}
function focusChosen() {
  focus(panel.value?.querySelector<HTMLElement>('[aria-selected="true"]') ?? panel.value?.querySelector('button'));
}
watch(open, focusChosen, { flush: 'post' });

function nextLetter(from: number, direction: number) {
  const titles = item.value!.options!.map(option => option.title);
  return list.value!.children[nextInitial(titles, from, direction)] as HTMLElement;
}
function onKeydown({ key, target }: KeyboardEvent) {
  const direction = { ArrowLeft: -1, ArrowRight: 1 }[key];
  if (direction && hasLetters.value) {
    focus(nextLetter([...list.value!.children].indexOf(target as HTMLElement), direction));
  }
}
// With a pointer the next letter goes to the top of the list
function jump(direction: number) {
  const { top } = list.value!.getBoundingClientRect();
  const first = [...list.value!.children].findIndex(option => option.getBoundingClientRect().bottom > top + 10);
  nextLetter(first, direction).scrollIntoView();
}
</script>

<style>
/* Not scoped: Vuetify puts the dialog elsewhere in the page */
.tv-menu.v-overlay {
  align-items: stretch;
  justify-content: flex-end;
}
.tv-menu > .v-overlay__content {
  width: 32vw;
  min-width: 320px;
  height: 100%;
  max-height: none;
  margin: 0;
}
.tv-menu__panel {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 5vh 1.5vw 0;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
}
.tv-menu__title {
  padding: 0 1rem 1rem;
  font-size: 1.6rem;
}
.tv-menu__letters {
  position: absolute;
  top: calc(5vh + 0.5rem);
  right: 2vw;
}
.tv-menu__letters button {
  padding: 0.3rem 0.6rem;
  border: 0;
  border-radius: 8px;
  background: none;
}
.tv-menu__letters button:hover {
  background: rgba(var(--v-theme-on-surface), 0.2);
}
.tv-menu__list {
  flex: 1;
  min-height: 0;
  padding: 6px 6px 5vh;
  overflow-y: auto;
  scrollbar-width: none;
}
.tv-menu__list::-webkit-scrollbar {
  display: none;
}
.tv-menu__option {
  display: flex;
  gap: 1rem;
  align-items: center;
  width: 100%;
  padding: 0.7rem 1rem;
  border: 0;
  border-radius: 8px;
  background: none;
  text-align: left;
}
.tv-menu__option:hover {
  background: rgba(var(--v-theme-on-surface), 0.1);
}
.tv-menu__check {
  flex: none;
  width: 24px;
}
.tv-menu__value {
  display: block;
  font-size: 0.85rem;
  opacity: 0.7;
}
</style>
