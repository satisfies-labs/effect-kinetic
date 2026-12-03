import { Schema } from "effect"
import { Component, Mount } from "effect/ui"
import { defineMotion, type MotionReport } from "@satisfies-labs/effect-kinetic"
import { describe, expectTypeOf, it } from "vite-plus/test"

type Silent<Args = {}> = Mount.Factory<Args, Component.Noop, Element>

type Reporting<Args = {}> = Mount.Factory<Args, MotionReport, Element>

// A rejected definition is checked by its `@ts-expect-error`, which fails the
// typecheck if the call ever compiles. The assertion beside it pins the
// accepted counterpart, so each test fails if either side changes.
describe("defineMotion", () => {
  it("issues a mount with no args that reports nothing", () => {
    expectTypeOf(defineMotion("FadeIn", { initial: { opacity: 0 }, animate: { opacity: 1 } })).toEqualTypeOf<Silent>()
  })

  it("takes a transition per state", () => {
    const Lift = defineMotion("Lift", {
      animate: { y: 0, transition: { duration: 0.2, ease: [0.23, 1, 0.32, 1] } },
      hover: { y: -2, transition: { type: "spring", bounce: 0.2 } }
    })

    expectTypeOf(Lift).toEqualTypeOf<Silent>()
  })

  it("rejects a top-level transition", () => {
    // @ts-expect-error -- a top-level `transition` is not an option; each state carries its own
    defineMotion("FadeIn", { animate: { opacity: 1 }, transition: { duration: 0.2 } })

    expectTypeOf(
      defineMotion("FadeIn", { animate: { opacity: 1, transition: { duration: 0.2 } } })
    ).toEqualTypeOf<Silent>()
  })

  it("accepts CSS variables", () => {
    expectTypeOf(defineMotion("Glow", { animate: { "--glow": 1 } })).toEqualTypeOf<Silent>()
  })

  it("rejects an unknown style key", () => {
    // @ts-expect-error -- `opacityy` is not a style key
    defineMotion("FadeIn", { animate: { opacityy: 1 } })
    // @ts-expect-error -- `scal` is not a style key
    defineMotion("Lift", { hover: { scal: 1.1 } })

    expectTypeOf(defineMotion("Lift", { hover: { scale: 1.1 } })).toEqualTypeOf<Silent>()
  })

  it("adds the present arg and the report with exit", () => {
    const AnimateToast = defineMotion("AnimateToast", { animate: { opacity: 1 }, exit: { opacity: 0 } })

    expectTypeOf(AnimateToast).toEqualTypeOf<Reporting<{ readonly present: boolean }>>()
  })

  it("types function states from the args", () => {
    const Progress = defineMotion("Progress", {
      args: { value: Schema.Number },
      animate: ({ value }) => ({ scaleX: value })
    })

    expectTypeOf(Progress).toEqualTypeOf<Silent<{ readonly value: number }>>()
  })

  it("gives function states the present arg with exit", () => {
    const Panel = defineMotion("Panel", {
      args: { side: Schema.Literals(["left", "right"]) },
      animate: { x: 0 },
      exit: ({ side, present }) => ({ x: side === "left" && !present ? "-100%" : "100%" })
    })

    expectTypeOf(Panel).toEqualTypeOf<Reporting<{ readonly side: "left" | "right"; readonly present: boolean }>>()
  })

  it("rejects an unknown style key in a function state", () => {
    // @ts-expect-error -- `opacityy` is not a style key, even in a function state
    defineMotion("Fade", { args: { n: Schema.Number }, animate: ({ n }) => ({ opacityy: n }) })

    expectTypeOf(
      defineMotion("Fade", { args: { n: Schema.Number }, animate: ({ n }) => ({ opacity: n }) })
    ).toEqualTypeOf<Silent<{ readonly n: number }>>()
  })

  it("rejects reading an arg that isn't declared", () => {
    // @ts-expect-error -- `nope` is not a declared arg
    defineMotion("Fade", { args: { n: Schema.Number }, animate: ({ nope }) => ({ opacity: nope }) })

    expectTypeOf(defineMotion("Fade", { args: { n: Schema.Number }, animate: (args) => ({ opacity: args.n }) }))
      .parameter(0)
      .toEqualTypeOf<{ readonly n: number }>()
  })

  it("reports with press, drag or pinch", () => {
    expectTypeOf(defineMotion("Tap", { press: { scale: 0.95 } })).toEqualTypeOf<Reporting>()
    expectTypeOf(defineMotion("Drag", { drag: true, dragOptions: { axis: "x" } })).toEqualTypeOf<Reporting>()
    expectTypeOf(defineMotion("Zoom", { pinch: true })).toEqualTypeOf<Reporting>()
  })

  it("keeps animate and inView exclusive", () => {
    // @ts-expect-error -- `animate` and `inView` are two rest states
    defineMotion("Reveal", { animate: { opacity: 1 }, inView: { opacity: 1 } })

    expectTypeOf(defineMotion("Reveal", { inView: { opacity: 1 } })).toEqualTypeOf<Silent>()
  })

  it("keeps scroll exclusive with the rest states and exit", () => {
    // @ts-expect-error -- `scroll` and `animate` would fight for the same values
    defineMotion("Shrink", { scroll: { keyframes: { scale: [1, 0.9] } }, animate: { opacity: 1 } })
    // @ts-expect-error -- `scroll` and `exit` would fight for the same values
    defineMotion("Shrink", { scroll: { keyframes: { scale: [1, 0.9] } }, exit: { opacity: 0 } })

    const Shrink = defineMotion("Shrink", {
      scroll: { keyframes: { scale: [1, 0.9] }, offset: ["start start", "end start"] }
    })

    expectTypeOf(Shrink).toEqualTypeOf<Silent>()
  })

  it("needs Mount.map before onMount when it reports", () => {
    const Exit = defineMotion("Exit", { exit: { opacity: 0 } })

    expectTypeOf(Exit({ present: true })).toEqualTypeOf<Mount.Issued<MotionReport, never, Element, MotionReport>>()
  })
})
