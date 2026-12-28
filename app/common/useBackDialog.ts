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
  watch(open, step);

  onScopeDispose(router.afterEach((to, _, failure) => {
    if (stepping) {
      stepping = false;
      step();
    }
    // A video opens over the dialog
    else if (!failure && !to.params.videoId) {
      open.value = isInHistory();
    }
  }));
  return open;
}
