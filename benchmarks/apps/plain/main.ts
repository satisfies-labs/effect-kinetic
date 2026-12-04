// effect/ui with no animation: the same list and Model as the effect-kinetic
// app, minus the mounts. It is the framework's floor, so the gap to the
// effect-kinetic app is what the animation layer costs.
import { Effect, Layer, Schema } from "effect"
import { UiSchema } from "effect/ui"
import { BrowserHost, Html } from "effect/ui/html"
import { ids, rowsFrom, rowCount } from "../spec.ts"

const Row = Schema.Struct({ id: Schema.Number, label: Schema.String })

const BenchMessage = UiSchema.TaggedEnum({
  ClickedAdd: { count: Schema.Number },
  ClickedRemove: { id: Schema.Number },
  ClickedRemoveAll: {}
})

const Bench = Html.component({
  name: "Bench",
  model: Schema.Struct({ rows: Schema.Array(Row), nextId: Schema.Number }),
  message: BenchMessage
}).make({
  init: () => ({ rows: rowsFrom(0, rowCount.initial), nextId: rowCount.initial }),
  update: {
    ClickedAdd: ($, { count }) =>
      $.evolve({ rows: [...$.model.rows, ...rowsFrom($.model.nextId, count)], nextId: $.model.nextId + count }),
    ClickedRemove: ($, { id }) => $.evolve({ rows: $.model.rows.filter((row) => row.id !== id) }),
    ClickedRemoveAll: ($) => $.evolve({ rows: [] })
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
