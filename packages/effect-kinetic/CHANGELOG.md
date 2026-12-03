# Changelog

All notable changes are documented here. This file is maintained by [release-please](https://github.com/googleapis/release-please) from [Conventional Commits](https://www.conventionalcommits.org/).

## [0.1.2](https://github.com/satisfies-labs/effect-kinetic/compare/v0.1.1...v0.1.2) (2026-12-03)


### Bug Fixes

* point aliases and release config to scoped package name ([e450efd](https://github.com/satisfies-labs/effect-kinetic/commit/e450efd24724d2f87a4104b351dafa465fa5fb89))
* update import paths to include scope for effect-kinetic ([11eeadc](https://github.com/satisfies-labs/effect-kinetic/commit/11eeadcb05caefd859447bb95d68680549590bbc))
* update package name to include scope ([ebd6b2a](https://github.com/satisfies-labs/effect-kinetic/commit/ebd6b2a02e5d350da1a87306d15c25357018c310))

## [0.1.1](https://github.com/satisfies-labs/effect-kinetic/compare/v0.1.0...v0.1.1) (2026-12-03)


### Features

* add definemotion with enter, exit, gestures and scroll ([fc96c71](https://github.com/satisfies-labs/effect-kinetic/commit/fc96c71f8f93f7537aee1b9470bb95c87d1d79c0))
* add motion reports and target resolution ([a420922](https://github.com/satisfies-labs/effect-kinetic/commit/a4209229e17e74d2bfc98beaa98eec6c53fede9e))
* **gestures:** add hover, press, focus, in-view, drag and pinch sources ([a21928c](https://github.com/satisfies-labs/effect-kinetic/commit/a21928c4203cf81a27a55073f03862d3a8e3bceb))

## 0.1.0 (2026-12-03)

### Features

* `defineMotion`: Motion animations for effect/ui elements, as mounts.
* States: `initial`, `animate`, `inView`, `focus`, `hover`, `press`, `drag`, `pinch`, `exit`, each with its own `transition`, and states as functions of the mount's args.
* `exit` adds a `present` arg; the mount reports `Exited` once the exit finishes, and an interrupted exit reports nothing.
* Reports as a `MotionReport` tagged union: `Exited`, `Pressed`, `DragStarted`, `DragEnded`, `PinchEnded`.
* `scroll` links keyframes to the element's scroll progress.
* `prefers-reduced-motion` respected by default, read from `HtmlSubscription.MediaQueries`.
* Misspelled style keys rejected at compile time, in object and function states.
