import type { Watched } from '~/common/watched';

const KEY = 'jw_tvWatching';

/** The videos that somebody did not finish in TV mode, the last one first. They stay in this browser */
export const useWatchingStore = defineStore('watching', () => {
  const list = shallowRef(parseWatched(localStorage.getItem(KEY)));
  const get = (lank: string) => list.value.find(watched => watched.lank === lank);

  function save(watched: Watched) {
    list.value = withWatched(list.value, watched);
    try {
      localStorage.setItem(KEY, JSON.stringify(list.value));
    }
    catch {
      // Full or blocked: it then lasts for this visit
    }
  }

  return { list, get, save };
});
