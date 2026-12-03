// The kit Dialog's portal owns its element's
// mount, so the motion goes on the popup and the backdrop, which have none.
// `holdExit` keeps the dialog shown while the popup's exit runs.
import { defineMotion, MotionReport } from "@satisfies-labs/effect-kinetic"
import { Schema } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { Dialog, DialogDismissReason } from "effect/ui/kit"

// A modal is not anchored to a trigger, so it scales from its center.
const easeOut = [0.23, 1, 0.32, 1] as const

export const AnimateDialogPopup = defineMotion("AnimateDialogPopup", {
  initial: { opacity: 0, scale: 0.96 },
  animate: { opacity: 1, scale: 1, transition: { duration: 0.25, ease: easeOut } },
  exit: { opacity: 0, scale: 0.96, transition: { duration: 0.2, ease: easeOut } }
})

// The backdrop fades with the popup. The dialog closes on the popup's report
// only, so the backdrop's exit is not tracked.
export const AnimateDialogBackdrop = defineMotion("AnimateDialogBackdrop", {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.25, ease: easeOut } },
  exit: { opacity: 0, transition: { duration: 0.2, ease: easeOut } }
})

const Phase = Schema.Literals(["closed", "open", "closing"])

const SettingsMessage = UiSchema.TaggedEnum({
  RequestedOpenSettingsDialog: {},
  RequestedCloseSettingsDialog: { reason: DialogDismissReason },
  CompletedAnimateDialogPopup: {}
})

export const Settings = Html.component({
  name: "Settings",
  model: Schema.Struct({ phase: Phase }),
  message: SettingsMessage
}).make({
  init: () => ({ phase: "closed" as const }),
  update: {
    // Opening during "closing" interrupts the exit: the mount retargets from
    // the popup's current values.
    RequestedOpenSettingsDialog: ($) => $.evolve({ phase: "open" }),
    RequestedCloseSettingsDialog: ($) => ($.model.phase === "open" ? $.evolve({ phase: "closing" }) : $.model),
    CompletedAnimateDialogPopup: ($) => ($.model.phase === "closing" ? $.evolve({ phase: "closed" }) : $.model)
  },
  view: (h, model) =>
    Dialog(h, {
      props: { open: model.phase === "open", holdExit: model.phase === "closing" },
      onEmit: {
        RequestedOpen: () => SettingsMessage.RequestedOpenSettingsDialog(),
        RequestedClose: ({ reason }) => SettingsMessage.RequestedCloseSettingsDialog({ reason }),
        Settled: () => undefined
      },
      view: (dialog) =>
        h.div(
          dialog.trigger(h.button).children("Settings"),
          dialog.portal(h.div)?.children(
            dialog
              .backdrop(h.div.class("backdrop"))
              ?.onMount(
                AnimateDialogBackdrop({ present: model.phase === "open" }).pipe(Mount.map(() => Component.noop))
              ),
            dialog
              .popup(h.div.class("popup"))
              .onMount(
                AnimateDialogPopup({ present: model.phase === "open" }).pipe(
                  Mount.map((report) =>
                    MotionReport.matchOrElse(
                      report,
                      { Exited: () => SettingsMessage.CompletedAnimateDialogPopup() },
                      () => Component.noop
                    )
                  )
                )
              )
              .children(dialog.title(h.h2).children("Settings"), dialog.close(h.button).children("Close"))
          )
        )
    })
})
