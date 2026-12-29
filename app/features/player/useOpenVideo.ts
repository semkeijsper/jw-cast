/**
 * Opens and closes the dialog for the video in the URL. `home` is the address
 * of the catalog, for a visit that started at the video. Give the dialog
 * `:close-on-back="false"`, or Vuetify cancels the Back that closes it.
 */
export function useOpenVideo(home: () => string, isMissing: () => boolean) {
  const route = useRoute();
  const router = useRouter();

  const open = computed(() => !!route.params.videoId);
  let closing = false;
  function close() {
    // Going back takes a moment, in which a second Escape would leave the catalog too
    if (closing || !open.value) {
      return;
    }
    closing = true;
    if (history.state.back) {
      router.back();
    }
    else {
      router.replace(home());
    }
  }

  // An open menu can cancel the way back
  onScopeDispose(router.afterEach((_to, _from, failure) => {
    if (failure) {
      closing = false;
    }
  }));

  // Vuetify gives the focus back only to a button of the dialog itself
  let opener: HTMLElement | null = null;
  watch(open, isOpen => {
    closing = false;
    if (isOpen) {
      opener = document.activeElement as HTMLElement | null;
    }
  });
  function focusOpener() {
    opener?.focus({ preventScroll: true });
  }

  const notFound = ref(false);
  watch(() => open.value && isMissing(), missing => {
    if (missing) {
      notFound.value = true;
      close();
    }
  });

  return { open, close, focusOpener, notFound };
}
