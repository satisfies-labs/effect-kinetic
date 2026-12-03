// Hover and exit share one definition, since
// the row takes one mount.
import { defineMotion, MotionReport } from "@satisfies-labs/effect-kinetic"
import { Schema } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

// The row collapses its height so the rows below close the gap without a
// layout animation. `hover` only applies on devices that can hover.
const easeOut = [0.23, 1, 0.32, 1] as const

export const AnimateNoteRow = defineMotion("AnimateNoteRow", {
  initial: { opacity: 0, x: -8 },
  animate: {
    opacity: 1,
    x: 0,
    height: "auto",
    backgroundColor: "rgba(0, 0, 0, 0)",
    transition: { duration: 0.2, ease: easeOut }
  },
  hover: { backgroundColor: "rgba(0, 0, 0, 0.04)", transition: { duration: 0.15, ease: "easeOut" } },
  exit: { opacity: 0, height: 0, transition: { duration: 0.2, ease: easeOut } }
})

const Row = Schema.Struct({ id: Schema.String, title: Schema.String, removing: Schema.Boolean })

const NoteListMessage = UiSchema.TaggedEnum({
  ClickedDelete: { id: Schema.String },
  CompletedAnimateNoteRow: { id: Schema.String }
})

export const NoteList = Html.component({
  name: "NoteList",
  props: Schema.Struct({ notes: Schema.Array(Row) }),
  model: Schema.Struct({ rows: Schema.Array(Row) }),
  message: NoteListMessage
}).make({
  init: ($) => ({ rows: $.props.notes }),
  update: {
    ClickedDelete: ($, { id }) =>
      $.evolve({ rows: $.model.rows.map((r) => (r.id === id ? { ...r, removing: true } : r)) }),
    CompletedAnimateNoteRow: ($, { id }) => $.evolve({ rows: $.model.rows.filter((r) => r.id !== id) })
  },
  view: (h, model) =>
    h.ul.children(
      model.rows.map((row) =>
        h.li
          .key(row.id)
          .attr("style", "overflow: hidden")
          // A removing row is inert so a second click can't delete it twice.
          .attr("inert", row.removing ? "" : undefined)
          .onMount(
            AnimateNoteRow({ present: !row.removing }).pipe(
              Mount.map((report) =>
                MotionReport.matchOrElse(
                  report,
                  { Exited: () => NoteListMessage.CompletedAnimateNoteRow({ id: row.id }) },
                  () => Component.noop
                )
              )
            )
          )
          .children(
            h.span(row.title),
            h.button.on("click", NoteListMessage.ClickedDelete({ id: row.id })).children("Delete")
          )
      )
    )
})
