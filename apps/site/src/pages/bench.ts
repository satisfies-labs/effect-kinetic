import { Option, Schema } from "effect"
import { Head, UiSchema, type View } from "effect/ui"
import { Html } from "effect/ui/html"
import { Tabs } from "effect/ui/kit"
import cpu1 from "../../../../benchmarks/results/cpu-1.json"
import cpu4 from "../../../../benchmarks/results/cpu-4.json"
import { frameworks, geomean, source } from "../frameworks.ts"

// Renders bench/results/cpu-*.json as written by `bun run bench`. No number
// on this page is typed by hand.

type App = "vanilla" | "react" | "vue" | "svelte" | "plain" | "kinetic"

type Key = "mount" | "addMany" | "removeAll" | "hoverSweep" | "scriptMs" | "heapMb" | "droppedFrames" | "longTasks"

interface Spread {
  readonly median: number
  readonly p25: number
  readonly p75: number
}

type Summary = Record<App, Record<Key, Spread> & { readonly bundle: { readonly raw: number; readonly gzip: number } }>

interface Result {
  readonly date: string
  readonly runs: number
  readonly cpuSlowdown: number
  readonly chrome: string
  readonly summary: Summary
}

interface Metric {
  readonly key: Key
  readonly label: string
  readonly detail: string
  readonly unit: "ms" | "MB" | ""
}

const Profile = Schema.Literals(["cpu-1", "cpu-4"])

type Profile = typeof Profile.Type

const profiles: ReadonlyArray<{
  readonly id: Profile
  readonly name: string
  readonly note: string
  readonly result: Result
}> = [
  {
    id: "cpu-1",
    name: "This machine",
    note: "Chrome at full speed, on the machine that ran the suite.",
    result: cpu1
  },
  {
    id: "cpu-4",
    name: "Slow device",
    note: "CPU throttled 4× through Chrome DevTools, the setting Lighthouse uses for mobile. Only JavaScript slows down; the GPU and compositor run at full speed.",
    result: cpu4
  }
]

const apps: ReadonlyArray<{ readonly id: App; readonly name: string; readonly note: string }> = [
  {
    id: "vanilla",
    name: "motion, vanilla",
    note: "Plain DOM with motion's animate, hover and press. No framework."
  },
  {
    id: "react",
    name: "motion/react",
    note: "React 19 with motion.li, whileHover, whileTap and AnimatePresence."
  },
  {
    id: "vue",
    name: "motion-v",
    note: "Vue 3 with Motion for Vue: motion.li, whileHover, whilePress and AnimatePresence."
  },
  {
    id: "svelte",
    name: "motion, Svelte",
    note: "Svelte 5 with motion's vanilla API in {@attach}, as Motion's Svelte guide shows. Motion has no Svelte component."
  },
  {
    id: "plain",
    name: "effect/ui, static",
    note: "effect/ui with no animation at all: the framework's floor. Rows appear and leave at once."
  },
  {
    id: "kinetic",
    name: "effect-kinetic",
    note: "effect/ui with one defineMotion per row. A row stays in the Model until its exit reports."
  }
]

const timings: ReadonlyArray<Metric> = [
  {
    key: "mount",
    label: "First 200 rows",
    detail: "Navigation to 200 rows rendered and every entrance finished.",
    unit: "ms"
  },
  {
    key: "addMany",
    label: "Add 100 rows",
    detail: "Click to 100 new rows rendered and their entrances finished.",
    unit: "ms"
  },
  {
    key: "removeAll",
    label: "Remove 300 rows",
    detail: "Click to every exit finished and every row removed.",
    unit: "ms"
  },
  {
    key: "hoverSweep",
    label: "Hover 40 rows",
    detail: "Pointer across 40 rows and away, until every hover settled.",
    unit: "ms"
  }
]

const costs: ReadonlyArray<Metric> = [
  { key: "scriptMs", label: "Script time", detail: "Main-thread JavaScript, whole session.", unit: "ms" },
  { key: "heapMb", label: "JS heap", detail: "Retained at the end, after a forced GC.", unit: "MB" },
  { key: "droppedFrames", label: "Dropped frames", detail: "Frames more than 1.5 vsyncs late.", unit: "" },
  { key: "longTasks", label: "Long tasks", detail: "Main-thread tasks over 50 ms.", unit: "" }
]

const compared = ["mount", "addMany", "removeAll"] as const

const format = (value: number, unit: Metric["unit"]): string => {
  switch (unit) {
    case "MB":
      return `${value.toFixed(1)} MB`
    case "ms":
      return `${Math.round(value)} ms`
    case "":
      return String(Math.round(value))
  }
}

const labelOf = (key: Key): string => timings.find((metric) => metric.key === key)?.label ?? key

// The static app animates nothing, so it never counts as the lowest: it is the floor, not a contender.
const lowest = (summary: Summary, key: Key): number =>
  Math.min(...apps.flatMap((app) => (app.id === "plain" ? [] : [summary[app.id][key].median])))

const ms = (value: number): string => (value >= 100 ? `${Math.round(value)} ms` : `${value.toFixed(1)} ms`)

// Bars share one scale per metric across both profiles, so a slow-device bar
// is visibly longer than the same app on this machine.
const scaleOf = (key: Key): number =>
  Math.max(...profiles.flatMap((profile) => apps.map((app) => profile.result.summary[app.id][key].p75)))

const percent = (value: number, scale: number): string => `${((value / scale) * 100).toFixed(2)}%`

const latest = profiles.map((profile) => profile.result).reduce((a, b) => (a.date > b.date ? a : b))

export const BenchMessage = UiSchema.TaggedEnum({ SelectedProfile: { value: Profile } })

export type BenchMessage = typeof BenchMessage.Type

export const BenchPage = Html.component({
  name: "BenchPage",
  model: Schema.Struct({ profile: Profile }),
  message: BenchMessage
}).make({
  init: () => ({ profile: "cpu-1" as const }),
  update: { SelectedProfile: ($, { value }) => $.evolve({ profile: value }) },
  head: () => [Head.title("Benchmarks")],
  view: (h, model) => {
    type Child = View.Input<BenchMessage>

    const bar = (summary: Summary, app: App, metric: Metric): Child => {
      const spread = summary[app][metric.key]
      const best = app !== "plain" && spread.median === lowest(summary, metric.key)
      const scale = scaleOf(metric.key)

      return h.div
        .class("grid grid-cols-[6.5rem_1fr_4.5rem] items-center gap-3 text-sm sm:grid-cols-[8.5rem_1fr_5.5rem]")
        .children(
          h.span
            .class(best ? "font-medium" : "text-ink/70")
            .children(apps.find((entry) => entry.id === app)?.name ?? app),
          h.div.class("relative h-7 flex-1 bg-ink/[0.06]").children(
            h.div
              .class("bar-fill absolute inset-y-0 left-0", best ? "bg-lemon" : "bg-ink")
              .style({ width: percent(spread.median, scale) }),
            h.div
              .attr("aria-hidden", "true")
              .class("absolute top-1/2 h-px -translate-y-1/2 bg-ink/50")
              .style({
                left: percent(spread.p25, scale),
                width: `calc(${percent(spread.p75, scale)} - ${percent(spread.p25, scale)})`
              })
          ),
          h.span
            .class("text-right font-mono tabular-nums", best && "font-medium")
            .children(format(spread.median, metric.unit))
        )
    }

    const chart = (summary: Summary, metric: Metric): Child =>
      h.figure
        .class("flex flex-col gap-3")
        .children(
          h.figcaption
            .class("flex flex-col gap-0.5")
            .children(
              h.span.class("font-display text-lg font-semibold tracking-display").children(metric.label),
              h.span.class("text-sm text-gray").children(metric.detail)
            ),
          h.div.class("flex flex-col gap-2").children(...apps.map((app) => bar(summary, app.id, metric)))
        )

    const costTable = (summary: Summary): Child =>
      h.div.class("overflow-x-auto").children(
        h.table.class("w-full min-w-[34rem] border-collapse text-left text-sm").children(
          h.thead.children(
            h.tr
              .class("border-b border-ink")
              .children(
                h.th.class("py-2 pr-4 font-medium").children("Session cost"),
                ...apps.map((app) => h.th.class("py-2 pr-4 text-right font-medium").children(app.name))
              )
          ),
          h.tbody.children(
            ...costs.map((metric) =>
              h.tr
                .key(metric.key)
                .class("border-b border-ink/10")
                .children(
                  h.th
                    .class("py-3 pr-4 font-normal")
                    .children(
                      h.span.class("block").children(metric.label),
                      h.span.class("block text-xs text-gray").children(metric.detail)
                    ),
                  ...apps.map((app) => {
                    const spread = summary[app.id][metric.key]
                    const best = app.id !== "plain" && spread.median === lowest(summary, metric.key)

                    return h.td
                      .class("py-3 pr-4 text-right font-mono tabular-nums")
                      .children(
                        h.span
                          .class("whitespace-nowrap", best && "bg-lemon px-1 text-olive")
                          .children(format(spread.median, metric.unit))
                      )
                  })
                )
            )
          )
        )
      )

    const panelBody = (summary: Summary): Child =>
      h.div
        .class("flex flex-col gap-12")
        .children(
          h.div
            .class("grid gap-x-16 gap-y-12 lg:grid-cols-2")
            .children(...timings.map((metric) => chart(summary, metric))),
          costTable(summary)
        )

    const profileTabs = Tabs(h, {
      props: { value: model.profile, tabs: profiles.map((profile) => ({ value: profile.id })) },
      onEmit: {
        // The kit emits the tab value as a string; only the two profiles are drawn.
        Selected: ({ value }) =>
          Option.match(Schema.decodeUnknownOption(Profile)(value), {
            onNone: () => undefined,
            onSome: (profile) => BenchMessage.SelectedProfile({ value: profile })
          })
      },
      view: (tabs) =>
        tabs.root(h.div).children(
          tabs.list(h.div.attr("aria-label", "Device profile").class("flex gap-1 border-b border-ink/15")).children(
            ...profiles.map((profile) =>
              tabs
                .tab({
                  element: h.button.class(
                    "tab -mb-px flex min-h-12 flex-col items-start border-b-2 px-4 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                  ),
                  value: profile.id
                })
                .children(
                  h.span.class("font-medium").children(profile.name),
                  h.span.class("text-xs text-gray").children(`CPU ×${profile.result.cpuSlowdown}`)
                )
            )
          ),
          ...profiles.map((profile) =>
            tabs
              .panel({ element: h.section.class("pt-6"), value: profile.id })
              ?.children(
                h.p.class("max-w-prose text-sm text-gray").children(profile.note),
                h.p
                  .class("mt-1 max-w-prose pb-10 text-xs text-gray")
                  .children(
                    "Bar: median. Line: 25th to 75th percentile. Lemon: lowest median among the animated apps. Entrances and exits last 200 ms."
                  ),
                panelBody(profile.result.summary)
              )
          )
        )
    })

    const [fast, slow] = profiles

    const ratio = (app: App, key: Key) =>
      fast === undefined || slow === undefined
        ? 1
        : slow.result.summary[app][key].median / fast.result.summary[app][key].median

    const slowdown: Child = h.section.class("mt-16 border-t border-ink/10 pt-12").children(
      h.h2.class("font-display text-2xl font-semibold tracking-display").children("Slowdown at 4× CPU throttling"),
      h.p.class("mt-2 max-w-prose text-gray").children("Median at 4× divided by median at full speed."),
      h.div.class("mt-8 overflow-x-auto").children(
        h.table.class("w-full min-w-[34rem] border-collapse text-left text-sm").children(
          h.thead.children(
            h.tr
              .class("border-b border-ink")
              .children(
                h.th.class("py-2 pr-4 font-medium").children(h.span.class("sr-only").children("App")),
                ...compared.map((key) => h.th.class("py-2 pr-4 text-right font-medium").children(labelOf(key)))
              )
          ),
          h.tbody.children(
            ...apps.map((app) =>
              h.tr
                .key(app.id)
                .class("border-b border-ink/10")
                .children(
                  h.th.class("py-3 pr-4 font-normal").children(app.name),
                  ...compared.map((key) =>
                    h.td
                      .class("py-3 pr-4 text-right font-mono tabular-nums")
                      .children(`×${ratio(app.id, key).toFixed(2)}`)
                  )
                )
            )
          )
        )
      )
    )

    const ratios = frameworks.map((framework) => ({ ...framework, ratio: geomean(framework.id) }))
    const ratioScale = Math.max(...ratios.map((entry) => entry.ratio))

    const frameworkTable = (
      title: string,
      rows: ReadonlyArray<{ readonly label: string; readonly cell: (id: (typeof frameworks)[number]["id"]) => string }>
    ): Child =>
      h.div.class("overflow-x-auto").children(
        h.table.class("w-full min-w-[40rem] border-collapse text-left text-sm").children(
          h.thead.children(
            h.tr
              .class("border-b border-ink")
              .children(
                h.th.class("py-2 pr-4 font-medium").children(title),
                ...frameworks.map((framework) =>
                  h.th
                    .class("py-2 pr-4 text-right font-medium", framework.id === "effect-ui" && "bg-lemon/60")
                    .children(framework.name)
                )
              )
          ),
          h.tbody.children(
            ...rows.map((row) =>
              h.tr
                .key(row.label)
                .class("border-b border-ink/10")
                .children(
                  h.th.class("py-2 pr-4 font-normal").children(row.label),
                  ...frameworks.map((framework) =>
                    h.td
                      .class(
                        "py-2 pr-4 text-right font-mono tabular-nums whitespace-nowrap",
                        framework.id === "effect-ui" && "bg-lemon/30"
                      )
                      .children(row.cell(framework.id))
                  )
                )
            )
          )
        )
      )

    const frameworkSection: Child = h.section
      .attr("aria-labelledby", "framework-cost")
      .class("pb-16")
      .children(
        h.h2
          .attr("id", "framework-cost")
          .class("font-display text-3xl font-semibold tracking-display")
          .children("1. What effect/ui costs, before any animation"),
        h.p
          .class("mt-3 max-w-prose text-gray")
          .children(
            `In js-framework-benchmark, the keyed table most UI frameworks publish numbers for, Effect UI ran ${geomean("effect-ui").toFixed(2)}× as much JavaScript as vanilla JS across nine operations (geometric mean). Measured by the Effect team, not by us, on another machine: compare the frameworks with each other, not with the animation numbers below.`
          ),
        h.figure.class("mt-8 flex max-w-3xl flex-col gap-2").children(
          ...ratios.map((entry) =>
            h.div
              .key(entry.id)
              .class("grid grid-cols-[6.5rem_1fr_4.5rem] items-center gap-3 text-sm sm:grid-cols-[8.5rem_1fr_5.5rem]")
              .children(
                h.span.class(entry.id === "effect-ui" ? "font-medium" : "text-ink/70").children(entry.name),
                h.div
                  .class("relative h-7 flex-1 bg-ink/[0.06]")
                  .children(
                    h.div
                      .class("bar-fill absolute inset-y-0 left-0", entry.id === "effect-ui" ? "bg-lemon" : "bg-ink")
                      .style({ width: percent(entry.ratio, ratioScale) })
                  ),
                h.span.class("text-right font-mono tabular-nums").children(`${entry.ratio.toFixed(2)}×`)
              )
          ),
          h.figcaption
            .class("mt-2 text-xs text-gray")
            .children(
              "Geometric mean of JavaScript time across the nine operations, as a multiple of vanilla JS. Shorter is faster."
            )
        ),
        h.div.class("mt-10 flex flex-col gap-10").children(
          frameworkTable(
            "Median JavaScript time",
            source.operations.map((operation, index) => ({
              label: operation.throttle === 1 ? operation.label : `${operation.label} (CPU ×${operation.throttle})`,
              cell: (id) => ms(source.scriptMs[id][index] ?? 0)
            }))
          ),
          frameworkTable("Page load and memory", [
            { label: "Compressed size", cell: (id) => `${source.load[id].gzipKb} kB` },
            { label: "First paint", cell: (id) => ms(source.load[id].firstPaintMs) },
            { label: "Memory after load", cell: (id) => `${source.load[id].readyMb} MB` },
            { label: "Memory with 1,000 rows", cell: (id) => `${source.load[id].runMb} MB` }
          ])
        ),
        h.p
          .class("mt-6 max-w-prose text-xs text-gray")
          .children(
            `${source.date}, ${source.harness}, ${source.browser}, ${source.machine}. ${source.method}. `,
            h.a.attr("href", source.source).class("underline").children("Methodology"),
            " · ",
            h.a.attr("href", source.raw).class("underline").children("Raw results")
          )
      )

    return h.div.class("mx-auto max-w-6xl px-6 pb-24").children(
      h.div
        .class("max-w-3xl pt-20 pb-14")
        .children(
          h.h1
            .class("font-display text-5xl leading-[1.05] font-semibold tracking-display text-balance sm:text-6xl")
            .children("Benchmarks"),
          h.p
            .class("mt-6 max-w-prose text-lg text-gray")
            .children(
              "Two questions, measured separately: what effect/ui costs as a framework, and what Motion costs in each framework. Lower is better."
            )
        ),
      frameworkSection,
      h.section
        .attr("aria-labelledby", "motion-cost")
        .class("border-t border-ink/10 pt-12")
        .children(
          h.h2
            .attr("id", "motion-cost")
            .class("font-display text-3xl font-semibold tracking-display")
            .children("2. What Motion costs, in each framework"),
          h.p
            .class("mt-3 max-w-prose text-gray")
            .children(
              "The same animated list, built with Motion the way each framework's official integration or guide shows, and driven through the same steps in Chrome by us. effect/ui, static is the same list with no animation: the gap between it and effect-kinetic is what effect-kinetic adds. Solid is left out: Motion has no official Solid integration."
            )
        ),
      h.ul.class("grid gap-6 pt-10 pb-16 sm:grid-cols-3").children(
        ...apps.map((entry) =>
          h.li
            .key(entry.id)
            .class("border-t border-ink pt-3")
            .children(
              h.span.class("block font-medium").children(entry.name),
              h.span.class("mt-1 block text-sm text-gray").children(entry.note),
              h.span
                .class("mt-3 block font-mono text-xs tabular-nums")
                .children(`${(cpu4.summary[entry.id].bundle.gzip / 1024).toFixed(1)} kB gzip`)
            )
        )
      ),
      profileTabs,
      slowdown,
      h.section.class("mt-16 border-t border-ink/10 pt-12").children(
        h.h2.class("font-display text-2xl font-semibold tracking-display").children("Method"),
        h.dl.class("mt-4 grid max-w-3xl grid-cols-[auto_1fr] gap-x-8 gap-y-2 text-sm").children(
          ...[
            ["Runs", `${latest.runs} per app and profile, apps interleaved`],
            ["Browser", `Chrome ${latest.chrome}, 1280 × 800`],
            ["Builds", "Production, minified"],
            ["Measured", new Date(latest.date).toLocaleDateString("en-GB", { dateStyle: "long" })],
            ["Source", "bench/apps, bench/run.ts"],
            ["Reproduce", "bun run bench"]
          ].flatMap(([term = "", value = ""]) => [
            h.dt.class("text-gray").children(term),
            h.dd.class(term === "Source" || term === "Reproduce" ? "font-mono text-xs leading-5" : "").children(value)
          ])
        )
      )
    )
  }
})
