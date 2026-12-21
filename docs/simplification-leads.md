# Simplification leads

Candidates noticed during the cast rewrite (December 2026). They are leads from reading the code, not measured. Remove an item when it is done or rejected.

1. **Local player.** `usePlyrPlayer.ts` (369 lines) has a load-id race guard and three resume helpers (`captureResume`, `markResume`, `resetResume`); `VideoDialog.vue` has four watchers that each call `loadPlayer`/`destroyPlayer`. Likely collapses to one "source or cast state changed" watcher and one resume position. Needs `pnpm test:e2e`, which needs jw.org access.
2. **Playback store.** The cast slice is now a pure mirror of the receiver. The local slice is only read for the handoff position and the transcript clock. Could shrink to a few refs, taking `types/playback.ts` with it. `useCast` reads `localPositionOf(video)` and writes `setCastConnecting`/`setCastActive`/`castIdle`; `VideoDialog` reads `isCastTarget`/`isCastingVideo`/`positionFor`/`lastCastPosition`.
3. **Cast diagnostics.** `useCastLog.ts`, `CastDebugPanel.vue` and `utils/castError.ts` (about 225 lines) exist to debug on phones. Keep until casting is confirmed on hardware.
4. **Fullscreen CSS in `VideoDialog.vue`.** About 90 lines of global overrides. Recheck after the player is simplified.
5. **Legacy TV support.** Flattened CSS twins, swap script, theme plugin, polyfills, `CompatPanel`. Whether Tizen users justify it is a product decision; check analytics.
6. **`CLAUDE.md`.** About 400 lines, partly restating code.
