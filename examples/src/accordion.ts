// The kit panel owns its element's mount, so
// the height animates on a wrapper inside it. `holdExit` keeps the panel in
// the page while the wrapper collapses.
import { defineMotion, MotionReport } from "@satisfies-labs/effect-kinetic"
import { Schema } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { Accordion, AccordionItem } from "effect/ui/kit"

// Height is the one layout property worth animating here: there is no
// transform that reveals content. Under reduced motion the height is instant
// and only the opacity fades.
const easeInOut = [0.77, 0, 0.175, 1] as const

export const AnimateAnswer = defineMotion("AnimateAnswer", {
  initial: { height: 0, opacity: 0 },
  animate: { height: "auto", opacity: 1, transition: { duration: 0.25, ease: easeInOut } },
  exit: { height: 0, opacity: 0, transition: { duration: 0.2, ease: easeInOut } }
})

const questions = [
  { id: "shipping", question: "How long does shipping take?", answer: "3 to 5 days." },
  { id: "returns", question: "Can I return an item?", answer: "Within 30 days." }
]

const FaqMessage = UiSchema.TaggedEnum({
  ToggledQuestions: { open: Schema.Array(Schema.String) },
  CompletedAnimateAnswer: { id: Schema.String }
})

export const Faq = Html.component({
  name: "Faq",
  // `closing` holds the panels whose answer is still collapsing.
  model: Schema.Struct({ open: Schema.Array(Schema.String), closing: Schema.Array(Schema.String) }),
  message: FaqMessage
}).make({
  init: () => ({ open: [], closing: [] }),
  update: {
    ToggledQuestions: ($, { open }) =>
      $.evolve({
        open,
        closing: [
          ...$.model.closing.filter((id) => !open.includes(id)),
          ...$.model.open.filter((id) => !open.includes(id))
        ]
      }),
    CompletedAnimateAnswer: ($, { id }) => $.evolve({ closing: $.model.closing.filter((c) => c !== id) })
  },
  view: (h, model) =>
    Accordion(h, {
      props: { value: model.open },
      onEmit: { Toggled: ({ value }) => FaqMessage.ToggledQuestions({ open: value }) },
      view: (accordion) =>
        accordion.root(h.div.class("faq")).children(
          questions.map((entry, index) =>
            AccordionItem(h, {
              key: entry.id,
              props: { value: entry.id, index, holdExit: model.closing.includes(entry.id) },
              view: (item) =>
                item.root(h.div).children(
                  item.header(h.h3).children(item.trigger(h.button).children(entry.question)),
                  item.panel(h.div)?.children(
                    h.div
                      .attr("style", "overflow: hidden")
                      .onMount(
                        AnimateAnswer({ present: model.open.includes(entry.id) }).pipe(
                          Mount.map((report) =>
                            MotionReport.matchOrElse(
                              report,
                              { Exited: () => FaqMessage.CompletedAnimateAnswer({ id: entry.id }) },
                              () => Component.noop
                            )
                          )
                        )
                      )
                      .children(h.p(entry.answer))
                  )
                )
            })
          )
        )
    })
})
