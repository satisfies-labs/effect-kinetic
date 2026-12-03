// effect-kinetic on effect/ui: one definition per row, exit held by the Model
// until the mount reports Exited.
import { Effect, Layer, Schema } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { BrowserHost, Html } from "effect/ui/html"
import { defineMotion, MotionReport } from "@satisfies-labs/effect-kinetic"
import { ids, rowsFrom, rowCount, timing } from "../spec.ts"

const AnimateRow = defineMotion("AnimateRow", {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: timing.enter },
  hover: { x: 4, transition: { duration: 0.15 } },
  press: { scale: 0.98, transition: { duration: 0.1 } },
  exit: { opacity: 0, height: 0, transition: timing.exit }
})

const Row = Schema.Struct({ id: Schema.Number, label: Schema.String, present: Schema.Boolean })

const BenchMessage = UiSchema.TaggedEnum({
  ClickedAdd: { count: Schema.Number },
  ClickedRemove: { id: Schema.Number },
  ClickedRemoveAll: {},
  ExitedRow: { id: Schema.Number }
})

const present = (count: number, from: number) => rowsFrom(from, count).map((row) => ({ ...row, present: true }))

const Bench = Html.component({
  name: "Bench",
  model: Schema.Struct({ rows: Schema.Array(Row), nextId: Schema.Number }),
  message: BenchMessage
}).make({
  init: () => ({ rows: present(rowCount.initial, 0), nextId: rowCount.initial }),
  update: {
    ClickedAdd: ($, { count }) =>
      $.evolve({ rows: [...$.model.rows, ...present(count, $.model.nextId)], nextId: $.model.nextId + count }),
    ClickedRemove: ($, { id }) =>
      $.evolve({ rows: $.model.rows.map((row) => (row.id === id ? { ...row, present: false } : row)) }),
    ClickedRemoveAll: ($) => $.evolve({ rows: $.model.rows.map((row) => ({ ...row, present: false })) }),
    ExitedRow: ($, { id }) => $.evolve({ rows: $.model.rows.filter((row) => row.id !== id || row.present) })
  },
  view: (h, model) =>
    h.div(
      h.div.class("controls").children(
        h.button
          .attr("data-testid", ids.add)
          .on("click", BenchMessage.ClickedAdd({ count: 1 }))
          .children("Add"),
        h.button
          .attr("data-testid", ids.addMany)
          .on("click", BenchMessage.ClickedAdd({ count: 100 }))
          .children("Add 100"),
        h.button.attr("data-testid", ids.removeAll).on("click", BenchMessage.ClickedRemoveAll()).children("Remove all")
      ),
      h.ul.attr("data-testid", ids.list).children(
        model.rows.map((row) =>
          h.li
            .key(String(row.id))
            .class("row")
            .attr("data-testid", ids.row)
            .onMount(
              AnimateRow({ present: row.present }).pipe(
                Mount.map((report) =>
                  MotionReport.matchOrElse(
                    report,
                    { Exited: () => BenchMessage.ExitedRow({ id: row.id }) },
                    () => Component.noop
                  )
                )
              )
            )
            .children(
              h.div.class("row-inner").children(
                row.label,
                h.button
                  .attr("data-testid", "remove")
                  .on("click", BenchMessage.ClickedRemove({ id: row.id }))
                  .children("Remove")
              )
            )
        )
      )
    )
})

const container = document.getElementById("app")

if (container === null) throw new Error("missing #app")

Effect.runFork(Layer.launch(BrowserHost.mount(Bench, {}, container)))
