import { Effect, Layer, Option, Schema } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { BrowserHost, Html } from "effect/ui/html"
import { defineMotion, MotionReport } from "@satisfies-labs/effect-kinetic"

const FadeIn = defineMotion("FadeIn", {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 1, ease: [0.23, 1, 0.32, 1] } },
  hover: { x: 4 },
  press: { scale: 0.98 },
  exit: { opacity: 0 }
})

const Enter = Html.component({ name: "Enter", model: Schema.Null, message: Schema.Never }).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    h.div
      .attr("data-testid", "card")
      .onMount(FadeIn({ present: true }).pipe(Mount.map(() => Component.noop)))
      .children("Card")
})

const AnimateItem = defineMotion("AnimateItem", {
  animate: { opacity: 1, transition: { duration: 0.3, ease: "linear" } },
  exit: { opacity: 0, transition: { duration: 0.6, ease: "linear" } }
})

const ListMessage = UiSchema.TaggedEnum({
  ClickedToggle: {},
  ExitedItem: {}
})

// `present` drives the item; `exited` counts the reports, so a test can tell
// an interrupted exit (no report) from a completed one.
const List = Html.component({
  name: "List",
  model: Schema.Struct({ present: Schema.Boolean, shown: Schema.Boolean, exited: Schema.Number }),
  message: ListMessage
}).make({
  init: () => ({ present: true, shown: true, exited: 0 }),
  update: {
    ClickedToggle: ($) => $.evolve({ present: !$.model.present, shown: true }),
    ExitedItem: ($) => $.evolve({ shown: $.model.present, exited: $.model.exited + 1 })
  },
  view: (h, model) =>
    h.div(
      h.button.on("click", ListMessage.ClickedToggle()).children("Toggle"),
      h.output.attr("data-testid", "exited").children(String(model.exited)),
      model.shown &&
        h.div
          .attr("data-testid", "item")
          .onMount(
            AnimateItem({ present: model.present }).pipe(
              Mount.map((report) =>
                MotionReport.matchOrElse(report, { Exited: () => ListMessage.ExitedItem() }, () => Component.noop)
              )
            )
          )
          .children("Item")
    )
})

const AnimateButton = defineMotion("AnimateButton", {
  animate: { scale: 1, transition: { duration: 0.1 } },
  hover: { scale: 1.2, transition: { duration: 0.1 } },
  press: { scale: 0.8, transition: { duration: 0.1 } }
})

const GestureMessage = UiSchema.TaggedEnum({ PressedButton: {} })

const Gestures = Html.component({
  name: "Gestures",
  model: Schema.Number,
  message: GestureMessage
}).make({
  init: () => 0,
  update: { PressedButton: ($) => $.model + 1 },
  view: (h, presses) =>
    h.div(
      h.button
        .attr("data-testid", "button")
        .attr("style", "margin: 80px")
        .onMount(
          AnimateButton().pipe(
            Mount.map((report) =>
              MotionReport.matchOrElse(report, { Pressed: () => GestureMessage.PressedButton() }, () => Component.noop)
            )
          )
        )
        .children("Press"),
      h.output.attr("data-testid", "presses").children(String(presses))
    )
})

const Slide = defineMotion("Slide", {
  initial: { x: 0, opacity: 0 },
  animate: { x: 100, opacity: 1, transition: { duration: 1, ease: "linear" } }
})

const Reduced = Html.component({ name: "Reduced", model: Schema.Null, message: Schema.Never }).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) => h.div.attr("data-testid", "slide").onMount(Slide()).children("Slide")
})

const Reveal = defineMotion("Reveal", {
  initial: { opacity: 0 },
  inView: { opacity: 1, transition: { duration: 0.2 } }
})

const Scroll = Html.component({ name: "Scroll", model: Schema.Null, message: Schema.Never }).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    h.div(
      h.div.attr("style", "height: 200vh").children("Spacer"),
      h.section.attr("data-testid", "reveal").onMount(Reveal()).children("Revealed")
    )
})

const Progress = defineMotion("Progress", {
  args: { value: Schema.Number },
  animate: ({ value }) => ({ scaleX: value, transition: { duration: 0.2 } })
})

const ProgressMessage = UiSchema.TaggedEnum({ ClickedStep: {} })

const Args = Html.component({ name: "Args", model: Schema.Number, message: ProgressMessage }).make({
  init: () => 0.2,
  update: { ClickedStep: ($) => Math.min(1, $.model + 0.4) },
  view: (h, value) =>
    h.div(
      h.button.on("click", ProgressMessage.ClickedStep()).children("Step"),
      h.div
        .attr("data-testid", "bar")
        .attr("style", "width: 200px; height: 8px; background: black; transform-origin: left")
        .onMount(Progress({ value }))
    )
})

const FocusRing = defineMotion("FocusRing", {
  animate: { scale: 1, transition: { duration: 0.1 } },
  focus: { scale: 1.1, transition: { duration: 0.1 } }
})

const Focus = Html.component({ name: "Focus", model: Schema.Null, message: Schema.Never }).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) => h.div(h.button.attr("data-testid", "focusable").onMount(FocusRing()).children("Focus me"))
})

const Draggable = defineMotion("Draggable", {
  drag: { scale: 1.1 },
  dragOptions: { axis: "x", momentum: false }
})

const DragMessage = UiSchema.TaggedEnum({ EndedDrag: { x: Schema.Number } })

const Drag = Html.component({ name: "Drag", model: Schema.Number, message: DragMessage }).make({
  init: () => 0,
  update: { EndedDrag: (_, { x }) => x },
  view: (h, x) =>
    h.div(
      h.div
        .attr("data-testid", "handle")
        .attr("style", "width: 60px; height: 60px; background: black; margin: 40px")
        .onMount(
          Draggable().pipe(
            Mount.map((report) =>
              MotionReport.matchOrElse(
                report,
                { DragEnded: ({ info }) => DragMessage.EndedDrag({ x: Math.round(info.offset.x) }) },
                () => Component.noop
              )
            )
          )
        ),
      h.output.attr("data-testid", "dragged").children(String(x))
    )
})

const Shrink = defineMotion("Shrink", {
  scroll: { keyframes: { opacity: [1, 0] }, offset: ["start start", "end start"] }
})

const Linked = Html.component({ name: "Linked", model: Schema.Null, message: Schema.Never }).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    h.div(
      h.header.attr("data-testid", "header").attr("style", "height: 400px").onMount(Shrink()).children("Header"),
      h.div.attr("style", "height: 300vh").children("Spacer")
    )
})

const Follow = defineMotion("Follow", {
  initial: { opacity: 0 },
  inView: { opacity: 1, transition: { duration: 0.1 } },
  inViewOptions: { once: false }
})

const Repeat = Html.component({ name: "Repeat", model: Schema.Null, message: Schema.Never }).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    h.div(
      h.div.attr("style", "height: 200vh").children("Spacer"),
      h.section.attr("data-testid", "follow").onMount(Follow()).children("Follows"),
      h.div.attr("style", "height: 200vh").children("Spacer")
    )
})

const Zoomable = defineMotion("Zoomable", {
  pinch: { opacity: 0.5 },
  pinchOptions: { scale: true, rotate: false }
})

const PinchMessage = UiSchema.TaggedEnum({ EndedPinch: { scale: Schema.Number } })

const Pinch = Html.component({ name: "Pinch", model: Schema.Number, message: PinchMessage }).make({
  init: () => 1,
  update: { EndedPinch: (_, { scale }) => scale },
  view: (h, scale) =>
    h.div(
      h.div
        .attr("data-testid", "zoom")
        .attr("style", "width: 300px; height: 300px; background: black; margin: 100px")
        .onMount(
          Zoomable().pipe(
            Mount.map((report) =>
              MotionReport.matchOrElse(
                report,
                { PinchEnded: ({ info }) => PinchMessage.EndedPinch({ scale: Math.round(info.scale * 10) / 10 }) },
                () => Component.noop
              )
            )
          )
        ),
      h.output.attr("data-testid", "pinched").children(String(scale))
    )
})

const app = document.getElementById("app")

if (app === null) throw new Error("missing #app")

// One component per scenario, picked by `?scenario=`, so each test starts
// from a fresh mount.
const scenarios = {
  enter: (container: Element) => BrowserHost.mount(Enter, {}, container),
  exit: (container: Element) => BrowserHost.mount(List, {}, container),
  gestures: (container: Element) => BrowserHost.mount(Gestures, {}, container),
  reduced: (container: Element) => BrowserHost.mount(Reduced, {}, container),
  inview: (container: Element) => BrowserHost.mount(Scroll, {}, container),
  "inview-repeat": (container: Element) => BrowserHost.mount(Repeat, {}, container),
  args: (container: Element) => BrowserHost.mount(Args, {}, container),
  focus: (container: Element) => BrowserHost.mount(Focus, {}, container),
  drag: (container: Element) => BrowserHost.mount(Drag, {}, container),
  pinch: (container: Element) => BrowserHost.mount(Pinch, {}, container),
  scroll: (container: Element) => BrowserHost.mount(Linked, {}, container)
}

const Scenario = Schema.Literals([
  "enter",
  "exit",
  "gestures",
  "reduced",
  "inview",
  "inview-repeat",
  "args",
  "focus",
  "drag",
  "pinch",
  "scroll"
])

const scenario = Schema.decodeUnknownOption(Scenario)(new URLSearchParams(location.search).get("scenario"))

scenarios[Option.getOrElse(scenario, () => "enter" as const)](app).pipe(Layer.launch, Effect.runFork)
