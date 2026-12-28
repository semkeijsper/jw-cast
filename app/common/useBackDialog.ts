import type { Router } from 'vue-router';

/** Waits for the step in the history that closing a dialog takes. A second step at once would get lost */
export function afterNavigation(router: Router, run: () => void) {
  const stop = router.afterEach(() => {
    stop();
    setTimeout(run);
  });
}

/**
 * Whether a dialog is open, kept in the history of the browser, so that Back
 * closes it on the first page of a visit too. Give the dialog
 * `:close-on-back="false"`, or Vuetify cancels that Back
 */
export function useBackDialog(name: string) {
  const router = useRouter();
  const isInHistory = () => history.state?.dialog === name;
  const open = ref(isInHistory());

  // A step takes a moment, in which the dialog can be closed or opened again
  let stepping = false;
  function step() {
    if (stepping || open.value === isInHistory()) {
      return;
    }
    stepping = true;
    if (open.value) {
      router.push({ query: router.currentRoute.value.query, force: true, state: { dialog: name } });
    }
    else {
      router.back();
    }
  }
  // A video can open over the dialog, which then waits below it
  const currentVideo = () => router.currentRoute.value.params.videoId;
  let videoId = currentVideo();
  watch(open, isOpen => {
    if (isOpen) {
      videoId = currentVideo();
    }
    step();
  });

  onScopeDispose(router.afterEach((to, _, failure) => {
    if (stepping) {
      stepping = false;
      step();
    }
    else if (!failure && to.params.videoId === videoId) {
      open.value = isInHistory();
    }
  }));
  return open;
}
