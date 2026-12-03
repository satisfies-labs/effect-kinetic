# Contributing to effect-kinetic

This guide gets you from clone to pull request.

## Setup

```sh
git clone https://github.com/satisfies-labs/effect-kinetic && cd effect-kinetic
bun install          # Bun version in .bun-version
bun run dev          # the demo site, with a live stage per behavior
```

The e2e tests run Playwright against an installed Chrome (`bunx playwright install chrome` if you have none).

## Everyday commands

| Command          | What it does                                                  |
| :--------------- | :------------------------------------------------------------ |
| `bun run check`  | format, lint (Oxlint with the anti-slop rules) and type check |
| `bun run test`   | unit and type tests (`packages/effect-kinetic/test`)          |
| `bun run build`  | the package (`vp pack`) and every app                         |
| `bun run e2e`    | Playwright tests in `apps/e2e`                                |
| `bun run verify` | all of the above: run it before every push                    |
| `bun run bench`  | the benchmarks; writes `benchmarks/results/`                  |

## Layout

- `packages/effect-kinetic`: the published package. `src/motion.ts` is the public API; `src/internal/` holds the engine (one Stream per mount), the gesture sources and the pure target resolution.
- `apps/site`: the demo site, an effect/ui app with two routes.
- `apps/e2e`: fixtures and Playwright specs for the package and the site.
- `benchmarks`: the same list in vanilla motion, motion/react and effect-kinetic, and the harness that drives them.
- `examples`: usage files, type-checked with the rest.

## Ground rules

- TypeScript strict, Effect v4 conventions: Schema for data, Scope and Stream for lifecycle. No `any`, no `as`, no mutable flags or floating promises.
- A new option or report gets a type test, a unit test where logic is pure, and an e2e test in `apps/e2e` for what the browser does.
- Comments say why, never what. File names are kebab-case.
- `effect` and `motion` are exact peer versions. Bumping them is its own pull request, with the e2e suite and the benchmarks re-run.

## Commits and releases

[Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `build:`, `ci:`, `chore:`, with an optional scope (`feat(gestures): …`). [release-please](https://github.com/googleapis/release-please) turns them into the changelog, the version in `packages/effect-kinetic/package.json` and a GitHub release; the same workflow (`.github/workflows/release.yml`) then publishes the package to npm with provenance. Its release PR triggers no CI on its own: run `gh workflow run CI --ref <release branch>` before merging it.
