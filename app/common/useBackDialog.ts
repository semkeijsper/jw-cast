/**
 * Whether a dialog is open, kept in the history of the browser, so that Back
 * closes it on the first page of a visit too. Give the dialog
 * `:close-on-back="false"`, or Vuetify cancels that Back
 */
export function useBackDialog(name: string) {
  const router = useRouter();
  const isInHistory = () => history.state?.dialog === name;
  const open = ref(isInHistory());

  onScopeDispose(router.afterEach((to, _, failure) => {
    // A video opens over the dialog
    if (!failure && !to.params.videoId) {
      open.value = isInHistory();
    }
  }));
  watch(open, () => {
    if (open.value === isInHistory()) {
      return;
    }
    if (open.value) {
      router.push({ query: router.currentRoute.value.query, force: true, state: { dialog: name } });
    }
    else {
      router.back();
    }
  });
  return open;
}
