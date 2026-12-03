# Changelog

All notable changes are documented here. This file is maintained by [release-please](https://github.com/googleapis/release-please) from [Conventional Commits](https://www.conventionalcommits.org/).

## 0.1.0 (2026-12-03)

### Features

* `defineMotion`: Motion animations for effect/ui elements, as mounts.
* States: `initial`, `animate`, `inView`, `focus`, `hover`, `press`, `drag`, `pinch`, `exit`, each with its own `transition`, and states as functions of the mount's args.
* `exit` adds a `present` arg; the mount reports `Exited` once the exit finishes, and an interrupted exit reports nothing.
* Reports as a `MotionReport` tagged union: `Exited`, `Pressed`, `DragStarted`, `DragEnded`, `PinchEnded`.
* `scroll` links keyframes to the element's scroll progress.
* `prefers-reduced-motion` respected by default, read from `HtmlSubscription.MediaQueries`.
* Misspelled style keys rejected at compile time, in object and function states.
