# effect-kinetic

Motion ([motion.dev](https://motion.dev)) animations for [effect/ui](https://effect.website), as mounts. One definition per element carries its enter, exit, gestures, viewport and scroll behavior; the Model drives it through mount args, and the mount reports back as messages.

```sh
bun add effect-kinetic effect@4.2.0 motion@14.14.0
```

```ts
import { defineMotion, MotionReport } from "@satisfies-labs/effect-kinetic";
import { Component, Mount } from "effect/ui";

export const AnimateToast = defineMotion("AnimateToast", {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.2 } },
  exit: { opacity: 0, y: 16, transition: { duration: 0.15 } },
});

// In a view: the toast stays rendered until its exit reports Exited.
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

Options, examples, benchmarks and known limits: [github.com/satisfies-labs/effect-kinetic](https://github.com/satisfies-labs/effect-kinetic#readme).

MIT © Satisfies Labs and effect-kinetic contributors.
