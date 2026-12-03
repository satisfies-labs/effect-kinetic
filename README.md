<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/symbol-on-dark.svg">
    <img alt="Satisfies Labs" src="assets/symbol-on-light.svg" width="72">
  </picture>
</p>

<h1 align="center">effect-kinetic</h1>

<p align="center"><b>Motion animations for effect/ui, as mounts.</b><br>
Enter, exit, gestures, viewport and scroll from <a href="https://motion.dev">Motion</a>, driven by the Model and reported back as messages in <a href="https://effect.website">effect/ui</a>.</p>

<p align="center">
  <a href="https://github.com/satisfies-labs/effect-kinetic/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/satisfies-labs/effect-kinetic/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://www.npmjs.com/package/effect-kinetic"><img alt="npm" src="https://img.shields.io/npm/v/effect-kinetic?color=C6FF5A&labelColor=0A0A0A"></a>
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/license-MIT-C6FF5A?labelColor=0A0A0A"></a>
</p>

<p align="center"><img alt="A toast stage from the demo site, beside the definition that runs it" src="assets/stage-toast.png" width="900"></p>

## Why

- **One definition per element.** An effect/ui element takes one mount, so `defineMotion` carries every behavior of that element: enter, exit, hover, press, focus, drag, pinch, in view and scroll.
- **Exits that wait.** A definition with `exit` takes a `present` arg. The element stays rendered while it animates out, then the mount reports `Exited` and `update` removes it. An exit interrupted by `present: true` turns around and reports nothing.
- **Driven by the Model.** A state can be a function of the mount's args, so a render with new args animates from wherever the element is.
- **Gestures as messages.** `Pressed`, `DragStarted`, `DragEnded` and `PinchEnded` go through `Mount.map` to `update`, like any other fact.
- **Typed to the style key.** A misspelled style is a compile error, in object and function states alike.
- **Reduced motion by default.** Transforms and layout values jump to their target, opacity and colors still animate.

## Install

```sh
bun add @satisfies-labs/effect-kinetic effect@4.2.0 motion@14.14.0
# or: npm install @satisfies-labs/effect-kinetic effect@4.2.0 motion@14.14.0
```

`effect` and `motion` are peer dependencies, pinned to the versions each release is tested against. effect/ui needs `strict` and `exactOptionalPropertyTypes` in `tsconfig.json`.

## Usage

A card that enters and lifts on hover. A definition with no `exit`, `press`, `drag` or `pinch` reports nothing, so it goes straight into `onMount`:

```ts
import { defineMotion } from "@satisfies-labs/effect-kinetic";

export const AnimateCard = defineMotion("AnimateCard", {
  initial: { opacity: 0, y: 8 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.2, ease: [0.23, 1, 0.32, 1] },
  },
  hover: { y: -2, transition: { duration: 0.15 } },
});

// In a view
h.article.onMount(AnimateCard()).children(title);
```

A toast that animates out before it is removed:

```ts
import { defineMotion, MotionReport } from "@satisfies-labs/effect-kinetic";
import { Component, Mount } from "effect/ui";

export const AnimateToast = defineMotion("AnimateToast", {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.2 } },
  exit: { opacity: 0, y: 16, transition: { duration: 0.15 } },
});

// In a view
h.li
  .key(toast.id)
  .onMount(
    AnimateToast({ present: toast.present }).pipe(
      Mount.map((report) =>
        MotionReport.matchOrElse(
          report,
          { Exited: () => Message.ExitedToast({ id: toast.id }) },
          () => Component.noop,
        ),
      ),
    ),
  );
```

A progress bar driven by an arg:

```ts
export const AnimateProgress = defineMotion("AnimateProgress", {
  args: { value: Schema.Number },
  animate: ({ value }) => ({
    scaleX: value,
    transition: { type: "spring", bounce: 0 },
  }),
});

h.div.class("bar").onMount(AnimateProgress({ value: model.progress }));
```

More in [`examples/`](examples/src): a modal on the kit `Dialog`, rows that collapse on removal, an accordion on the kit `Accordion`, a scroll reveal.

## Options

| Option                                                         | Applies                                                                                   |
| :------------------------------------------------------------- | :---------------------------------------------------------------------------------------- |
| `initial`                                                      | Written before the first paint, without animating                                         |
| `animate`                                                      | Rest state, on mount and whenever the args change it                                      |
| `inView`                                                       | Rest state reached when the element enters the viewport, instead of `animate`             |
| `focus`                                                        | While focused with `:focus-visible`                                                       |
| `hover`                                                        | While hovered by a mouse or pen, never on touch                                           |
| `press`                                                        | While pressed. Reports `Pressed` on a successful press                                    |
| `drag`                                                         | Makes the element draggable; `true` for no drag state. Reports `DragStarted`, `DragEnded` |
| `pinch`                                                        | Makes the element pinchable. Reports `PinchEnded`                                         |
| `exit`                                                         | Adds the `present` arg. Reports `Exited`                                                  |
| `scroll`                                                       | Links keyframes to the element's scroll progress. Not with `animate`, `inView` or `exit`  |
| `args`                                                         | Schema fields read by function states                                                     |
| `pressOptions`, `inViewOptions`, `dragOptions`, `pinchOptions` | The gesture's Motion options                                                              |

When several states apply, each value comes from the highest one, in Motion's order: `animate`/`inView`, `focus`, `hover`, `press`, `drag`, `pinch`, `exit`. Each state carries its own `transition`.

## Testing

A motion mount is a normal mount: a `Scene` or `Play` names it by its definition and answers it with `mounted`.

```ts
s.expectMount(AnimateToast({ present: true }))
  .click("Dismiss")
  .expectMount(AnimateToast({ present: false }))
  .mounted(AnimateToast, MotionReport.cases.Exited.make({}));
```

## Benchmarks

The same animated list built with vanilla motion, motion/react and effect-kinetic, driven through the same steps in Chrome, 15 runs each, at full speed and at 4× CPU throttling. Medians:

|                          | vanilla motion | motion/react | effect-kinetic |
| :----------------------- | -------------: | -----------: | -------------: |
| Bundle, gzip             |        29.7 kB |     115.9 kB |       115.7 kB |
| First 200 rows, ×1 / ×4  |   242 / 265 ms | 289 / 441 ms |   334 / 355 ms |
| Add 100 rows, ×1 / ×4    |   280 / 297 ms | 297 / 348 ms |   344 / 479 ms |
| Remove 300 rows, ×1 / ×4 |   263 / 282 ms | 296 / 431 ms |   313 / 598 ms |
| Hover 40 rows, ×1 / ×4   |   686 / 676 ms | 890 / 894 ms |   686 / 676 ms |

effect-kinetic costs the most when many rows enter or leave at once: each row runs its own mount fiber and Stream. Full results on the demo site's `/bench` page; reproduce with `bun run bench`.

## Known limits

- An element takes one mount. Kit parts that own one (the `Dialog` portal, the `Collapsible` and `Accordion` panel, the `Toast` root) can't take a motion mount: animate a child, or the `Dialog` popup, and use the kit's `holdExit`.
- `ToastProvider` can't wait for an external exit. Keep the toast list in your own Model to animate toasts out.
- No layout animations, stagger across elements, timelines or motion values in views.
- `scroll` follows the window, not a scrolling container.
- Mounts don't run on the server: give the element its `initial` style in the view when a flash before hydration matters.
- effect/ui is marked unstable. Each release follows one effect version.

## Repository

| Path                                                 | What                                                            |
| :--------------------------------------------------- | :-------------------------------------------------------------- |
| [`packages/effect-kinetic`](packages/effect-kinetic) | The published package                                           |
| [`apps/site`](apps/site)                             | Demo site: a live stage per behavior, and the benchmark results |
| [`apps/e2e`](apps/e2e)                               | Playwright tests against real Chrome                            |
| [`benchmarks`](benchmarks)                           | The three benchmark apps and their harness                      |
| [`examples`](examples)                               | Usage files, type-checked in CI                                 |

## Contributing

Start with [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE) © [Satisfies Labs](https://github.com/satisfies-labs) and effect-kinetic contributors. Fonts on the demo site: Funnel Display, Funnel Sans, Martian Mono (OFL).
