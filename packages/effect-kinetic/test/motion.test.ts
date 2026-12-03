import { describe, it } from "@effect/vitest"
import { Effect, Schema } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { defineMotion, MotionReport } from "@satisfies-labs/effect-kinetic"

const FadeIn = defineMotion("FadeIn", { initial: { opacity: 0 }, animate: { opacity: 1 } })

const Card = Html.component({ name: "Card", model: Schema.Null, message: Schema.Never }).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) => h.div.onMount(FadeIn()).children("Card")
})

const AnimateToast = defineMotion("AnimateToast", {
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 16 }
})

const ToastMessage = UiSchema.TaggedEnum({ ClickedDismiss: {}, ExitedToast: {} })

const Toast = Html.component({
  name: "Toast",
  model: Schema.Struct({ present: Schema.Boolean, shown: Schema.Boolean }),
  message: ToastMessage
}).make({
  init: () => ({ present: true, shown: true }),
  update: {
    ClickedDismiss: ($) => $.evolve({ present: false }),
    ExitedToast: ($) => $.evolve({ shown: false })
  },
  view: (h, model) =>
    h.div(
      model.shown &&
        h.div
          .attr("role", "status")
          .onMount(
            AnimateToast({ present: model.present }).pipe(
              Mount.map((report) =>
                MotionReport.matchOrElse(report, { Exited: () => ToastMessage.ExitedToast() }, () => Component.noop)
              )
            )
          )
          .children("Saved", h.button.on("click", ToastMessage.ClickedDismiss()).children("Dismiss"))
    )
})

describe("defineMotion", () => {
  it.effect("is issued by the view and ends silently", () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Card, {})
      s.expectMount(FadeIn()).mounted(FadeIn)
    })
  )

  it.effect("keeps the element through its exit and removes it on the Exited report", () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Toast, {})
      const status = HtmlLocator.role("status")
      s.expectMount(AnimateToast({ present: true }))
        .click("Dismiss")
        .expectMount(AnimateToast({ present: false }))
        .expect(status)
        .toExist()
        .mounted(AnimateToast, MotionReport.cases.Exited.make({}))
        .expect(status)
        .toHaveCount(0)
    })
  )
})
