import type { Watched } from '~/common/watched';

const KEY = 'jw_tvWatching';

/** The videos that somebody did not finish in TV mode, the last one first. They stay in this browser */
export const useWatchingStore = defineStore('watching', () => {
  const list = shallowRef<Watched[]>([]);
  const get = (lank: string) => list.value.find(watched => watched.lank === lank);

  function load() {
    try {
      list.value = parseWatched(localStorage.getItem(KEY));
    }
    catch {
      // Blocked: the list then lasts for this visit
    }
  }
  load();

  function save(watched: Watched) {
    // Another tab can have saved something since
    load();
    list.value = withWatched(list.value, watched);
    try {
      localStorage.setItem(KEY, JSON.stringify(list.value));
    }
    catch {
      // Blocked or full
    }
  }

  return { list, get, save };
});
