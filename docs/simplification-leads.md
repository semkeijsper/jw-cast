# Simplification leads

Candidates noticed during the cast rewrite (December 2026). They are leads from reading the code, not measured. Remove an item when it is done or rejected.

1. **Cast diagnostics.** `useCastLog.ts`, `CastDebugPanel.vue` and `utils/castError.ts` (about 225 lines) exist to debug on phones. Keep until casting is confirmed on hardware.
2. **Fullscreen CSS in `VideoDialog.vue`.** About 90 lines of global overrides. The player is simplified now (one build/destroy rule in `usePlyrPlayer.ts`), so this can be rechecked.
3. **Legacy TV support.** Flattened CSS twins, swap script, theme plugin, polyfills, `CompatPanel`. Whether Tizen users justify it is a product decision; check analytics.
4. **`CLAUDE.md`.** About 400 lines, partly restating code.
