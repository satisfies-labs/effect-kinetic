# anti-slop provenance

- Source: https://github.com/K-Mistele/anti-slop (fork of dmmulroy/anti-slop)
- Commit: 13b020367525e8c6efe6cede8f387697b2a8d907
- Copied with `skills/install-anti-slop/scripts/install.mjs` into `tools/oxlint/anti-slop/`.

## Deviations

- Imports of `@oxlint/plugins` rewritten to `vite-plus/lint/plugins`, as Vite+
  asks for JS plugins, so the rules load against the Oxlint Vite+ bundles.
- `plugins/landmines.ts` imports `@interfere/landmines` instead of
  `@interfere/landmines/testing`: 0.4.0 no longer exports that subpath, and its
  root export carries the same four rules.
- `xstate/` removed: the repository does not depend on xstate.
- Jev and diff rules not installed (paid, opt-in).
