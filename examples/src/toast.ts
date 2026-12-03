// The toast list lives in this Model, not in
// the kit's ToastProvider. The kit's toast root owns its element's mount and
// only waits for animations on itself, so a Motion exit can't hold it open.
import { defineMotion, MotionReport } from "@satisfies-labs/effect-kinetic"
import { Schema } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

// Module level, like a Command. One definition carries every behavior of the
// element, since the element takes one mount.
const easeOut = [0.23, 1, 0.32, 1] as const

export const AnimateToast = defineMotion("AnimateToast", {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.2, ease: easeOut } },
  // Press feedback is shorter than the entrance.
  press: { scale: 0.97, transition: { duration: 0.1, ease: easeOut } },
  exit: { opacity: 0, y: 16, transition: { duration: 0.15, ease: easeOut } }
})

const Toast = Schema.Struct({ id: Schema.String, text: Schema.String, present: Schema.Boolean })

const ToastsMessage = UiSchema.TaggedEnum({
  ClickedDismiss: { id: Schema.String },
  CompletedAnimateToast: { id: Schema.String }
})

export const Toasts = Html.component({
  name: "Toasts",
  props: Schema.Struct({ initial: Schema.Array(Toast) }),
  model: Schema.Struct({ toasts: Schema.Array(Toast) }),
  message: ToastsMessage
}).make({
  init: ($) => ({ toasts: $.props.initial }),
  update: {
    // Dismissing only marks the toast: it stays rendered through its exit.
    ClickedDismiss: ($, { id }) =>
      $.evolve({ toasts: $.model.toasts.map((t) => (t.id === id ? { ...t, present: false } : t)) }),
    // Reported once the exit animation finished. An exit that was interrupted
    // reports nothing, so a toast shown again is never removed by a stale exit.
    CompletedAnimateToast: ($, { id }) => $.evolve({ toasts: $.model.toasts.filter((t) => t.id !== id || t.present) })
  },
  view: (h, model) =>
    h.ol
      .attr("role", "status")
      .class("toasts")
      .children(
        model.toasts.map((toast) =>
          h.li
            .key(toast.id)
            .class("toast")
            .onMount(
              // `present` is required because the definition has an `exit`.
              AnimateToast({ present: toast.present }).pipe(
                Mount.map((report) =>
                  MotionReport.matchOrElse(
                    report,
                    { Exited: () => ToastsMessage.CompletedAnimateToast({ id: toast.id }) },
                    () => Component.noop
                  )
                )
              )
            )
            .children(
              h.span(toast.text),
              h.button
                .attr("aria-label", "Dismiss")
                .on("click", ToastsMessage.ClickedDismiss({ id: toast.id }))
                .children("×")
            )
        )
      )
})
