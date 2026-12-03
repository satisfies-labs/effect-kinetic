import { Schema } from "effect"
import { Component, Head, Mount, UiSchema, type View } from "effect/ui"
import { Html } from "effect/ui/html"
import { Dialog, DialogDismissReason } from "effect/ui/kit"
import { MotionReport } from "@satisfies-labs/effect-kinetic"
import { codeOf } from "../code.ts"
import {
  AnimateButton,
  AnimateCard,
  AnimateField,
  AnimateMeter,
  AnimatePopup,
  AnimateRow,
  AnimateToast,
  FollowScroll,
  RevealLine
} from "../motions.ts"

const Toast = Schema.Struct({ id: Schema.Number, text: Schema.String, present: Schema.Boolean })

const Row = Schema.Struct({ id: Schema.Number, label: Schema.String, present: Schema.Boolean })

const DialogPhase = Schema.Literals(["closed", "open", "closing"])

export const DemoModel = Schema.Struct({
  nextId: Schema.Number,
  toasts: Schema.Array(Toast),
  rows: Schema.Array(Row),
  dialog: DialogPhase,
  holds: Schema.Number,
  meter: Schema.Number,
  dragX: Schema.Number,
  log: Schema.Array(Schema.String)
})

export type DemoModel = typeof DemoModel.Type

export const DemoMessage = UiSchema.TaggedEnum({
  ClickedShowToast: {},
  ClickedDismissToast: { id: Schema.Number },
  ExitedToast: { id: Schema.Number },
  ClickedAddRow: {},
  ClickedRemoveRow: { id: Schema.Number },
  ExitedRow: { id: Schema.Number },
  RequestedOpenSettings: {},
  RequestedCloseSettings: { reason: DialogDismissReason },
  ExitedPopup: {},
  HeldButton: {},
  ClickedStepMeter: {},
  ClickedResetMeter: {},
  EndedDrag: { x: Schema.Number }
})

export type DemoMessage = typeof DemoMessage.Type

const rowLabels = [
  "Rename the release branch",
  "Answer the review on #214",
  "Ship 0.1.0",
  "Write the changelog",
  "Pin motion"
]

const toastTexts = ["Saved", "Copied to clipboard", "Branch protected", "Deploy queued"]

const logged = (log: ReadonlyArray<string>, line: string): ReadonlyArray<string> => [line, ...log].slice(0, 6)

const initialModel: DemoModel = {
  nextId: 3,
  toasts: [],
  rows: [
    { id: 0, label: rowLabels[0] ?? "", present: true },
    { id: 1, label: rowLabels[1] ?? "", present: true },
    { id: 2, label: rowLabels[2] ?? "", present: true }
  ],
  dialog: "closed",
  holds: 0,
  meter: 0.25,
  dragX: 0,
  log: []
}

// Each stage is a bracketed frame: the brand's two cut corners around the
// value in motion, as the symbol frames its square.
const stageClass = "stage relative grid min-h-60 place-items-center p-8"

const buttonClass =
  "inline-flex min-h-10 items-center gap-2 bg-ink px-4 font-sans text-sm text-chalk transition-[transform,background-color] duration-150 ease-out hover:bg-ink/85 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-40"

const quietButtonClass =
  "inline-flex min-h-10 items-center gap-2 border border-ink/20 px-4 font-sans text-sm text-ink transition-[transform,border-color] duration-150 ease-out hover:border-ink active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"

export const StagesPage = Html.component({
  name: "StagesPage",
  model: DemoModel,
  message: DemoMessage
}).make({
  init: () => initialModel,
  head: () => [Head.title("Stages")],
  update: {
    ClickedShowToast: ($) =>
      $.evolve({
        nextId: $.model.nextId + 1,
        toasts: [
          ...$.model.toasts,
          { id: $.model.nextId, text: toastTexts[$.model.nextId % toastTexts.length] ?? "Saved", present: true }
        ].slice(-3)
      }),
    ClickedDismissToast: ($, { id }) =>
      $.evolve({ toasts: $.model.toasts.map((toast) => (toast.id === id ? { ...toast, present: false } : toast)) }),
    ExitedToast: ($, { id }) =>
      $.evolve({
        toasts: $.model.toasts.filter((toast) => toast.id !== id || toast.present),
        log: logged($.model.log, `AnimateToast reported Exited (toast ${id})`)
      }),
    ClickedAddRow: ($) =>
      $.evolve({
        nextId: $.model.nextId + 1,
        rows: [
          ...$.model.rows,
          { id: $.model.nextId, label: rowLabels[$.model.nextId % rowLabels.length] ?? "", present: true }
        ]
      }),
    ClickedRemoveRow: ($, { id }) =>
      $.evolve({ rows: $.model.rows.map((row) => (row.id === id ? { ...row, present: false } : row)) }),
    ExitedRow: ($, { id }) =>
      $.evolve({
        rows: $.model.rows.filter((row) => row.id !== id || row.present),
        log: logged($.model.log, `AnimateRow reported Exited (row ${id})`)
      }),
    RequestedOpenSettings: ($) => $.evolve({ dialog: "open" }),
    RequestedCloseSettings: ($) => ($.model.dialog === "open" ? $.evolve({ dialog: "closing" }) : $.model),
    ExitedPopup: ($) =>
      $.model.dialog === "closing"
        ? $.evolve({ dialog: "closed", log: logged($.model.log, "AnimatePopup reported Exited") })
        : $.model,
    HeldButton: ($) =>
      $.evolve({ holds: $.model.holds + 1, log: logged($.model.log, "AnimateButton reported Pressed (held 0.6 s)") }),
    ClickedStepMeter: ($) => $.evolve({ meter: Math.min(1, Math.round(($.model.meter + 0.25) * 100) / 100) }),
    ClickedResetMeter: ($) => $.evolve({ meter: 0.05 }),
    EndedDrag: ($, { x }) => $.evolve({ dragX: x, log: logged($.model.log, `AnimateCard reported DragEnded (${x}px)`) })
  },
  view: (h, model) => {
    type Child = View.Input<DemoMessage>

    const frame = (
      id: string,
      title: string,
      lede: string,
      region: string,
      stage: Child,
      controls: ReadonlyArray<Child>
    ) =>
      h.section
        .attr("id", id)
        .attr("aria-labelledby", `${id}-title`)
        .class("grid gap-6 border-t border-ink/10 py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12")
        .children(
          h.div
            .class("flex flex-col gap-5")
            .children(
              h.header
                .class("flex flex-col gap-1")
                .children(
                  h.h2
                    .attr("id", `${id}-title`)
                    .class("font-display text-2xl font-semibold tracking-display")
                    .children(title),
                  h.p.class("max-w-prose text-gray").children(lede)
                ),
              stage,
              h.div.class("flex flex-wrap gap-2").children(...controls)
            ),
          h.pre
            .attr("aria-label", `${title} definition`)
            .class(
              "self-start overflow-x-auto bg-ink p-5 font-mono text-[0.72rem] leading-relaxed whitespace-pre-wrap text-chalk lg:mt-[4.25rem]"
            )
            .children(h.code.children(codeOf(region)))
        )

    const toastStage = h.div.class(stageClass, "items-end").children(
      h.ol
        .attr("aria-live", "polite")
        .class("flex w-full max-w-xs flex-col gap-2")
        .children(
          model.toasts.map((toast) =>
            h.li
              .key(String(toast.id))
              .class("flex items-center justify-between gap-4 bg-ink py-3 pr-2 pl-4 text-chalk")
              .onMount(
                AnimateToast({ present: toast.present }).pipe(
                  Mount.map((report) =>
                    MotionReport.matchOrElse(
                      report,
                      { Exited: () => DemoMessage.ExitedToast({ id: toast.id }) },
                      () => Component.noop
                    )
                  )
                )
              )
              .children(
                h.span
                  .class("flex items-center gap-3")
                  .children(h.span.attr("aria-hidden", "true").class("size-2 bg-lemon"), toast.text),
                h.button
                  .attr("aria-label", `Dismiss "${toast.text}"`)
                  .class(
                    "grid size-8 place-items-center text-chalk/70 hover:text-chalk focus-visible:outline-2 focus-visible:outline-lemon"
                  )
                  .on("click", DemoMessage.ClickedDismissToast({ id: toast.id }))
                  .children("×")
              )
          )
        ),
      model.toasts.length === 0 &&
        h.p.class("absolute inset-0 grid place-items-center text-gray").children("No toasts.")
    )

    const rowStage = h.div.class(stageClass, "place-items-stretch").children(
      h.ul.class("flex flex-col").children(
        model.rows.map((row) =>
          h.li
            .key(String(row.id))
            .attr("inert", row.present ? undefined : "")
            .class("overflow-hidden")
            .onMount(
              AnimateRow({ present: row.present }).pipe(
                Mount.map((report) =>
                  MotionReport.matchOrElse(
                    report,
                    { Exited: () => DemoMessage.ExitedRow({ id: row.id }) },
                    () => Component.noop
                  )
                )
              )
            )
            .children(
              h.div.class("flex items-center justify-between gap-4 border-b border-ink/10 py-3").children(
                h.span.children(row.label),
                h.button
                  .attr("aria-label", `Remove "${row.label}"`)
                  .class(
                    "min-h-8 px-2 text-sm text-gray underline-offset-4 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-ink"
                  )
                  .on("click", DemoMessage.ClickedRemoveRow({ id: row.id }))
                  .children("Remove")
              )
            )
        )
      ),
      model.rows.length === 0 && h.p.class("text-gray").children("No rows.")
    )

    const dialogStage = h.div.class(stageClass).children(
      Dialog(h, {
        props: { open: model.dialog === "open", holdExit: model.dialog === "closing" },
        onEmit: {
          RequestedOpen: () => DemoMessage.RequestedOpenSettings(),
          RequestedClose: ({ reason }) => DemoMessage.RequestedCloseSettings({ reason }),
          Settled: () => undefined
        },
        view: (dialog) =>
          h.div(
            dialog.trigger(h.button.class(buttonClass)).children("Open settings"),
            dialog.portal(h.div)?.children(
              dialog.backdrop(h.div.class("fixed inset-0 bg-ink/40")),
              dialog.viewport(h.div.class("fixed inset-0 grid place-items-center p-4")).children(
                dialog
                  .popup(h.div.class("w-full max-w-sm bg-chalk p-6 shadow-[0_24px_64px_-24px_rgb(10_10_10/0.5)]"))
                  .onMount(
                    AnimatePopup({ present: model.dialog === "open" }).pipe(
                      Mount.map((report) =>
                        MotionReport.matchOrElse(
                          report,
                          { Exited: () => DemoMessage.ExitedPopup() },
                          () => Component.noop
                        )
                      )
                    )
                  )
                  .children(
                    dialog
                      .title(h.h3.class("font-display text-xl font-semibold tracking-display"))
                      .children("Settings"),
                    dialog
                      .description(h.p.class("mt-2 text-gray"))
                      .children("Closes after the popup's exit animation."),
                    h.div
                      .class("mt-6 flex justify-end")
                      .children(dialog.close(h.button.class(buttonClass)).children("Close"))
                  )
              )
            )
          )
      })
    )

    const pressStage = h.div.class(stageClass).children(
      h.button
        .class(
          "min-h-14 bg-lemon px-8 font-display text-lg font-semibold text-olive focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
        )
        .onMount(
          AnimateButton().pipe(
            Mount.map((report) =>
              MotionReport.matchOrElse(report, { Pressed: () => DemoMessage.HeldButton() }, () => Component.noop)
            )
          )
        )
        .children("Hold to confirm"),
      h.p
        .attr("aria-live", "polite")
        .class("absolute bottom-4 left-6 font-mono text-xs text-gray")
        .children(`confirmed ${model.holds}×`)
    )

    const meterStage = h.div.class(stageClass).children(
      h.div
        .attr("role", "meter")
        .attr("aria-label", "Progress")
        .attr("aria-valuemin", "0")
        .attr("aria-valuemax", "100")
        .attr("aria-valuenow", String(Math.round(model.meter * 100)))
        .class("h-3 w-full max-w-sm bg-ink/10")
        .children(h.div.class("h-full origin-left bg-ink").onMount(AnimateMeter({ value: model.meter }))),
      h.p.class("absolute bottom-4 left-6 font-mono text-xs text-gray").children(`value: ${model.meter}`)
    )

    const dragStage = h.div.class(stageClass, "overflow-hidden").children(
      h.div
        .attr("role", "img")
        .attr("aria-label", "Draggable card")
        .class(
          "grid size-28 cursor-grab touch-none place-items-center bg-lemon font-mono text-xs text-olive active:cursor-grabbing"
        )
        .onMount(
          AnimateCard().pipe(
            Mount.map((report) =>
              MotionReport.matchOrElse(
                report,
                { DragEnded: ({ info }) => DemoMessage.EndedDrag({ x: Math.round(info.offset.x) }) },
                () => Component.noop
              )
            )
          )
        )
        .children("drag me"),
      h.p.class("absolute bottom-4 left-6 font-mono text-xs text-gray").children(`last drag: ${model.dragX}px`)
    )

    const focusStage = h.div
      .class(stageClass)
      .children(
        h.label
          .class("flex w-full max-w-sm flex-col gap-2")
          .children(
            h.span.class("text-sm text-gray").children("Release name"),
            h.span
              .class("relative block")
              .children(
                h.input
                  .attr("placeholder", "0.1.0")
                  .class("peer w-full border-b border-ink/30 bg-transparent py-2 text-lg outline-none"),
                h.span
                  .attr("aria-hidden", "true")
                  .class("absolute inset-x-0 -bottom-px h-0.5 origin-bottom bg-ink")
                  .onMount(AnimateField())
              )
          )
      )

    return h.div.children(
      h.div.class("mx-auto max-w-6xl px-6 pb-24").children(
        h.div
          .class("max-w-3xl pt-20 pb-16")
          .children(
            h.h1
              .class("font-display text-5xl leading-[1.05] font-semibold tracking-display text-balance sm:text-6xl")
              .children("Motion for effect/ui."),
            h.p
              .class("mt-6 max-w-prose text-lg text-gray")
              .children(
                "Each stage runs the definition shown beside it. Reports from the mounts go to the log at the bottom."
              )
          ),
        frame(
          "toast",
          "Enter, press, exit",
          "A toast stays rendered until its exit reports Exited.",
          "toast",
          toastStage,
          [h.button.class(buttonClass).on("click", DemoMessage.ClickedShowToast()).children("Show toast")]
        ),
        frame(
          "dialog",
          "Dialog exit",
          "The motion is on the kit Dialog's popup. holdExit keeps the dialog open until the popup reports Exited.",
          "dialog",
          dialogStage,
          []
        ),
        frame(
          "rows",
          "Removal and hover",
          "A removed row fades and collapses to zero height. Hover applies only to mouse and pen.",
          "row",
          rowStage,
          [h.button.class(buttonClass).on("click", DemoMessage.ClickedAddRow()).children("Add row")]
        ),
        frame("press", "Press with hold", "The press reports only when held for 0.6 s.", "press", pressStage, []),
        frame("meter", "State from args", "The bar's scale is a function of the value arg.", "progress", meterStage, [
          h.button.class(buttonClass).on("click", DemoMessage.ClickedStepMeter()).children("Add 25%"),
          h.button.class(quietButtonClass).on("click", DemoMessage.ClickedResetMeter()).children("Reset")
        ]),
        frame(
          "drag",
          "Drag",
          "Constrained, elastic past the edges. DragEnded carries the offset.",
          "drag",
          dragStage,
          []
        ),
        frame("focus", "Focus", "Follows :focus-visible, so it shows on keyboard focus only.", "focus", focusStage, []),
        h.section
          .attr("aria-labelledby", "reveal-title")
          .class("border-t border-ink/10 py-14")
          .children(
            h.h2
              .attr("id", "reveal-title")
              .class("font-display text-2xl font-semibold tracking-display")
              .children("In view and scroll"),
            h.p
              .class("mt-1 max-w-prose text-gray")
              .children(
                "The line reveals once, when 60% of it is visible. The bar follows the line's progress through the viewport."
              ),
            h.p
              .class(
                "mt-16 font-display text-4xl leading-tight font-semibold tracking-display text-balance sm:text-5xl"
              )
              .onMount(RevealLine())
              .children("Revealed when 60% visible."),
            h.div
              .class("mt-10 h-2 w-full bg-ink/10")
              .children(h.div.attr("aria-hidden", "true").class("h-full origin-left bg-lemon").onMount(FollowScroll())),
            h.pre
              .class(
                "mt-10 overflow-x-auto bg-ink p-5 font-mono text-[0.72rem] leading-relaxed whitespace-pre-wrap text-chalk"
              )
              .children(h.code.children(`${codeOf("reveal")}\n\n${codeOf("scroll")}`))
          ),
        h.section
          .attr("aria-labelledby", "log-title")
          .class("border-t border-ink/10 py-14")
          .children(
            h.h2
              .attr("id", "log-title")
              .class("font-display text-2xl font-semibold tracking-display")
              .children("Reports"),
            h.p.class("mt-1 text-gray").children("Newest first."),
            h.ol
              .attr("aria-live", "polite")
              .class("mt-6 flex flex-col gap-1 font-mono text-sm")
              .children(
                model.log.length === 0
                  ? h.li.class("text-gray").children("No reports yet.")
                  : model.log.map((line, index) => h.li.key(`${index}-${line}`).children(line))
              )
          )
      )
    )
  }
})
