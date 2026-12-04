# Framework benchmarks Implementation Plan

**Goal:** Show effect/ui's framework cost (Effect team's js-framework-benchmark) and Motion's cost per framework (our bench) side by side, without mixing them.

**Spec:** `docs/superpowers/specs/2026-12-04-framework-benchmarks-design.md`

## Global Constraints

- No hand-typed number on `/bench`; ratios and geometric means computed from JSON.
- New deps pinned, only in `benchmarks/package.json`.
- Every app follows `benchmarks/apps/spec.ts` (ids, 200 rows, 200 ms enter/exit).

## Review Focus

- A new app that never reaches 200 rows or leaves rows after remove-all: `run.ts` already throws; run `--runs 1` first.
- `plain` has no animations: `timed` waits for `getAnimations().length === 0`, which is immediate. Expected.
- Geometric mean must reproduce 4.12× for Effect UI from the script table.

### Task 1: Framework results JSON

- Create `benchmarks/results/effect-ui-jsfb.json`: source links, date, machine, versions, `script` and `memory` tables per framework (vanilla, effect-ui, react, vue, svelte, solid).

### Task 2: Vue, Svelte and plain effect/ui apps

- Add deps; create `apps/vue/`, `apps/svelte/`, `apps/plain/`; register in `vite.config.ts` and in `run.ts` `apps`.
- Verify: `bun run --cwd benchmarks build`, then `node run.ts --runs 1 --cpu 1`.

### Task 3: Bench page and README

- `/bench`: part 1 section (geomean bars + script table + memory/size table, source note), part 2 with six apps.
- README "Benchmarks": two tables, same split.
- Verify: `bun run check`, `bun run test`, e2e `site.spec.ts`.

### Task 4: Re-run and commit results

- `bun run bench` (15 runs, ×1 and ×4); regenerate README numbers from the JSON.
