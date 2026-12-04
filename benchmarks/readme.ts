// Prints the README's Benchmarks section from benchmarks/results/*.json, so the
// README carries no number typed by hand.
//
// Usage: node benchmarks/readme.ts > /tmp/section.md, then paste it under
// "## Benchmarks".
import { readFileSync } from "node:fs"

interface Spread {
  readonly median: number
}

type AppSummary = Record<string, Spread> & { readonly bundle: { readonly gzip: number } }

interface Result {
  readonly runs: number
  readonly summary: Record<string, AppSummary>
}

interface Jsfb {
  readonly source: string
  readonly date: string
  readonly operations: ReadonlyArray<{ readonly label: string; readonly throttle: number }>
  readonly scriptMs: Record<string, ReadonlyArray<number>>
  readonly load: Record<
    string,
    { readonly gzipKb: number; readonly firstPaintMs: number; readonly readyMb: number; readonly runMb: number }
  >
}

const read = <T>(name: string): T => JSON.parse(readFileSync(new URL(`./results/${name}`, import.meta.url), "utf8"))

const jsfb = read<Jsfb>("effect-ui-jsfb.json")

const fast = read<Result>("cpu-1.json")

const slow = read<Result>("cpu-4.json")

const frameworks = [
  ["vanilla", "Vanilla JS"],
  ["solid", "Solid"],
  ["svelte", "Svelte"],
  ["vue", "Vue"],
  ["effect-ui", "Effect UI"],
  ["react", "React"]
] as const

const apps = [
  ["vanilla", "motion"],
  ["react", "motion/react"],
  ["vue", "motion-v"],
  ["svelte", "motion + Svelte"],
  ["plain", "effect/ui, static"],
  ["kinetic", "effect-kinetic"]
] as const

const geomean = (id: string): number => {
  const base = jsfb.scriptMs["vanilla"] ?? []
  const values = jsfb.scriptMs[id] ?? []
  const logs = values.map((value, index) => Math.log(value / (base[index] ?? value)))

  return Math.exp(logs.reduce((sum, log) => sum + log, 0) / logs.length)
}

const ms = (value: number): string => (value >= 100 ? `${Math.round(value)} ms` : `${value.toFixed(1)} ms`)

const row = (cells: ReadonlyArray<string>): string => `| ${cells.join(" | ")} |`

const table = (head: ReadonlyArray<string>, rows: ReadonlyArray<ReadonlyArray<string>>): string =>
  [row(head), row(head.map((_, index) => (index === 0 ? ":--" : "--:"))), ...rows.map(row)].join("\n")

const median = (result: Result, app: string, key: string): number => result.summary[app]?.[key]?.median ?? 0

const both = (app: string, key: string): string =>
  `${Math.round(median(fast, app, key))} / ${Math.round(median(slow, app, key))} ms`

const lines = [
  "Two questions, measured separately.",
  "",
  "### 1. What effect/ui costs, before any animation",
  "",
  `In [js-framework-benchmark](${jsfb.source}), measured by the Effect team on ${jsfb.date}, Effect UI ran ${geomean("effect-ui").toFixed(2)}× as much JavaScript as vanilla JS across nine operations (geometric mean). Their machine, not ours: compare the frameworks with each other, not with part 2.`,
  "",
  table(
    ["", ...frameworks.map(([, name]) => name)],
    [
      ["**vs vanilla JS**", ...frameworks.map(([id]) => `**${geomean(id).toFixed(2)}×**`)],
      ...jsfb.operations.map((operation, index) => [
        operation.throttle === 1 ? operation.label : `${operation.label} (CPU ×${operation.throttle})`,
        ...frameworks.map(([id]) => ms(jsfb.scriptMs[id]?.[index] ?? 0))
      ]),
      ["Compressed size", ...frameworks.map(([id]) => `${jsfb.load[id]?.gzipKb} kB`)],
      ["First paint", ...frameworks.map(([id]) => ms(jsfb.load[id]?.firstPaintMs ?? 0))],
      ["Memory with 1,000 rows", ...frameworks.map(([id]) => `${jsfb.load[id]?.runMb} MB`)]
    ]
  ),
  "",
  "Median JavaScript time per operation. Lower is better.",
  "",
  "### 2. What Motion costs, in each framework",
  "",
  `The same animated list, built with Motion the way each framework's official integration or guide shows, driven through the same steps in Chrome by us, ${fast.runs} runs each, at full speed and at 4× CPU throttling. effect/ui, static is the same list with no animation: the gap to effect-kinetic is what effect-kinetic adds. Solid is left out: Motion has no official Solid integration. Medians:`,
  "",
  table(
    ["", ...apps.map(([, name]) => name)],
    [
      ["Bundle, gzip", ...apps.map(([id]) => `${((fast.summary[id]?.bundle.gzip ?? 0) / 1024).toFixed(1)} kB`)],
      ["First 200 rows, ×1 / ×4", ...apps.map(([id]) => both(id, "mount"))],
      ["Add 100 rows, ×1 / ×4", ...apps.map(([id]) => both(id, "addMany"))],
      ["Remove 300 rows, ×1 / ×4", ...apps.map(([id]) => both(id, "removeAll"))],
      ["Hover 40 rows, ×1 / ×4", ...apps.map(([id]) => both(id, "hoverSweep"))],
      ["Script time, ×1 / ×4", ...apps.map(([id]) => both(id, "scriptMs"))]
    ]
  ),
  "",
  "Entrances and exits last 200 ms, so an animated app can't go below about 200 ms on the first three rows; the static app has no animation to wait for. Full results on the demo site's `/bench` page; reproduce with `bun run bench`."
]

process.stdout.write(`${lines.join("\n")}\n`)
