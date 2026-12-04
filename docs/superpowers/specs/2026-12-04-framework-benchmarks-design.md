# Framework benchmarks: design

## Intent

Readers of the README and the `/bench` page should see where a cost comes from:
what effect/ui costs as a framework next to React, Vue, Svelte and Solid, and
what Motion adds in each framework, effect-kinetic included.

## Goals

- Part 1, the framework: show the Effect team's js-framework-benchmark results
  for Effect UI, React, Vue, Svelte, Solid and vanilla JS, as published, with
  their date, machine and links to the methodology and raw results.
- Part 2, the animation layer: our existing animated-list bench, run in every
  framework that Motion officially supports or documents, plus effect/ui with no
  animation, so the gap between effect/ui and effect-kinetic is our own cost.

## Non-goals

- Re-running js-framework-benchmark ourselves.
- Solid in part 2: Motion has no official Solid package or guide.
- Foldkit: the Effect launch page dropped it.

## Constraints

- No number on the page is typed by hand. Part 1 lives in a JSON file
  transcribed from the source; ratios and geometric means are computed.
- Part 1 numbers are labelled as measured by the Effect team on another machine,
  never mixed into the same table as ours.
- New dependencies only in `benchmarks/`: `vue`, `motion-v`, `@vueuse/core`,
  `svelte`, `@vitejs/plugin-vue`, `@sveltejs/vite-plugin-svelte`, pinned.

## Approaches

1. Cite their numbers + add our apps (picked). Cheap, sourced, and the two
   parts answer two different questions.
2. Re-run js-framework-benchmark locally. Comparable machine, but a second
   harness of six frameworks to keep building. Rejected.

## Part 2 apps

| id        | Framework | How Motion is used                                                     |
| --------- | --------- | ---------------------------------------------------------------------- |
| `vanilla` | none      | `animate`, `hover`, `press` (existing)                                 |
| `react`   | React 19  | `motion/react`: `motion.li`, `AnimatePresence` (existing)              |
| `vue`     | Vue 3     | `motion-v`: `motion.li`, `AnimatePresence`                             |
| `svelte`  | Svelte 5  | `motion` through `{@attach}` and `$effect`, per motion.dev/docs/svelte |
| `plain`   | effect/ui | no animation: the framework floor                                      |
| `kinetic` | effect/ui | effect-kinetic (existing)                                              |

Svelte has no exit component: the row stays in state with `present: false`,
animates out in an `$effect`, then is dropped, as the effect-kinetic app does.
`plain` removes rows at once and has no hover or press motion.
