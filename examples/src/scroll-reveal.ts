// A definition without `exit` takes no
// `present` arg and reports nothing, so the view needs no message for it.
import { defineMotion } from "@satisfies-labs/effect-kinetic"
import { Schema } from "effect"
import { Html } from "effect/ui/html"

// Reveals once, the first time the section enters the viewport. Leaving the
// viewport does not hide it again.
export const RevealSection = defineMotion("RevealSection", {
  initial: { opacity: 0, y: 24 },
  inView: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.23, 1, 0.32, 1] } },
  inViewOptions: { amount: 0.3 }
})

const Section = Schema.Struct({ id: Schema.String, title: Schema.String, body: Schema.String })

export const Landing = Html.component({
  name: "Landing",
  props: Schema.Struct({ sections: Schema.Array(Section) }),
  model: Schema.Null,
  message: Schema.Never
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    h.main.children(
      h.props.sections.map((section) =>
        h.section.key(section.id).onMount(RevealSection()).children(h.h2(section.title), h.p(section.body))
      )
    )
})
