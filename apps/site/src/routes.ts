import { Route } from "effect/ui"

// The site's pages. Links print from these, never by hand. `/*` catches the
// rest so the Router always has a route to show.
export const SiteRoute = Route.union({
  Stages: Route.make("/"),
  Bench: Route.make("/bench"),
  NotFound: Route.make("/*")
})
