import "./style.css"
import { Effect, Layer } from "effect"
import { Router } from "effect/ui"
import { BrowserHost, BrowserRouter } from "effect/ui/html"
import { SiteRoute } from "./routes.ts"
import { Site } from "./site.ts"

const container = document.getElementById("app")

if (container === null) throw new Error("index.html has no #app element")

Effect.runFork(
  Layer.launch(
    BrowserHost.mount(Site, Router.props(SiteRoute), container).pipe(
      Layer.provide(BrowserRouter.layer({ routes: SiteRoute }))
    )
  )
)
