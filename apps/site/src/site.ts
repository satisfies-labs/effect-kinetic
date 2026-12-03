import { Schema } from "effect"
import { Head, Router, UiSchema } from "effect/ui"
import { Html, HtmlHead } from "effect/ui/html"
import { BenchPage } from "./pages/bench.ts"
import { StagesPage } from "./pages/stages.ts"
import { SiteRoute } from "./routes.ts"

export const SiteMessage = UiSchema.TaggedEnum({ ChangedRoute: { route: SiteRoute } })

const navLinkClass =
  "text-sm underline-offset-4 hover:underline aria-[current=page]:font-medium aria-[current=page]:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"

// The shell every page shares: header, navigation, and the route's page in
// `main`. The route lives in the Model and follows the Router.
export const Site = Html.component({
  name: "Site",
  props: Schema.Struct({ route: SiteRoute }),
  model: Schema.Struct({ route: SiteRoute }),
  message: SiteMessage
}).make({
  init: ($) => ({ route: $.props.route }),
  update: { ChangedRoute: (_, { route }) => ({ route }) },
  subscriptions: ({ model }) => [
    Router.subscription(SiteRoute, model.route, (route) => SiteMessage.ChangedRoute({ route }))
  ],
  head: () => [Head.titleTemplate((title) => `${title} · effect-kinetic`), HtmlHead.lang("en")],
  view: (h, { route }) => {
    const current = (tag: (typeof SiteRoute.Type)["_tag"]) => (route._tag === tag ? "page" : undefined)

    return h.div.class("min-h-screen bg-chalk font-sans tracking-body text-ink antialiased").children(
      h.header.class("mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 pt-10").children(
        h.a
          .attr("href", SiteRoute.Stages.href())
          .class("flex items-center gap-3")
          .children(
            h.img.attr("src", "/symbole.svg").attr("alt", "").attr("width", "28").attr("height", "28"),
            h.span
              .class("font-display text-lg font-semibold tracking-display whitespace-nowrap")
              .children(
                h.span.class("max-sm:sr-only").children("satisfies labs "),
                h.span
                  .class("font-normal text-gray")
                  .children(h.span.class("max-sm:hidden").children("/ "), "effect-kinetic")
              )
          ),
        h.nav
          .attr("aria-label", "Site")
          .children(
            h.ul
              .class("flex gap-6")
              .children(
                h.li.children(
                  h.a
                    .attr("href", SiteRoute.Stages.href())
                    .attr("aria-current", current("Stages"))
                    .class(navLinkClass)
                    .children("Stages")
                ),
                h.li.children(
                  h.a
                    .attr("href", SiteRoute.Bench.href())
                    .attr("aria-current", current("Bench"))
                    .class(navLinkClass)
                    .children("Benchmarks")
                )
              )
          )
      ),
      h.main.children(
        SiteRoute.match(route, {
          Stages: (page) => StagesPage(h, { key: SiteRoute.printPath(page) }),
          Bench: (page) => BenchPage(h, { key: SiteRoute.printPath(page) }),
          NotFound: () =>
            h.section
              .class("mx-auto max-w-6xl px-6 pt-20 pb-24")
              .children(
                h.h1.class("font-display text-5xl font-semibold tracking-display").children("No page here."),
                h.p
                  .class("mt-6 text-lg text-gray")
                  .children(
                    "This address isn't one of the site's pages. ",
                    h.a
                      .attr("href", SiteRoute.Stages.href())
                      .class("text-ink underline underline-offset-4")
                      .children("Go to the stages")
                  )
              )
        })
      )
    )
  }
})
