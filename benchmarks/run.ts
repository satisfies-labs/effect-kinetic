// Benchmark harness. Runs each app's production build in Chrome and drives it
// through the same scenarios with Playwright, reading timings from the page
// and from the Chrome DevTools Protocol.
//
// Each scenario runs `runs` times per app in a fresh page, in interleaved
// order (vanilla, react, vue, svelte, plain, kinetic, vanilla, ...) so drift in machine load hits
// every app equally. We report the median and the spread (p25-p75).
//
// Usage: node bench/run.ts [--runs 15] [--cpu 4]
// Writes benchmarks/results/cpu-<slowdown>.json.
import { readFileSync, writeFileSync } from "node:fs"
import { createServer } from "node:http"
import { extname, join } from "node:path"
import { gzipSync } from "node:zlib"
import { chromium, type Page } from "@playwright/test"

const apps = ["vanilla", "react", "vue", "svelte", "plain", "kinetic"] as const

type App = (typeof apps)[number]

const flag = (name: string, fallback: number): number => {
  const index = process.argv.indexOf(`--${name}`)
  const value = index === -1 ? Number.NaN : Number(process.argv[index + 1])

  return Number.isFinite(value) ? value : fallback
}

const runs = flag("runs", 15)

const cpuSlowdown = flag("cpu", 4)

const dist = new URL("./dist", import.meta.url).pathname

// --- Static server over the production build ---------------------------------

const types = new Map([
  [".html", "text/html"],
  [".js", "text/javascript"],
  [".css", "text/css"]
])

const server = createServer((request, response) => {
  const path = join(dist, decodeURIComponent((request.url ?? "/").split("?")[0] ?? "/"))
  const file = path.endsWith("/") ? join(path, "index.html") : path

  let body: Buffer

  try {
    body = readFileSync(file)
  } catch {
    response.writeHead(404).end()

    return
  }

  response.writeHead(200, { "content-type": types.get(extname(file)) ?? "application/octet-stream" }).end(body)
})

await new Promise<void>((resolve) => server.listen(4330, resolve))

// --- Bundle size: the entry chunk and every chunk it imports -----------------

const chunkOf = (app: App): string => {
  const html = readFileSync(join(dist, app, "index.html"), "utf8")
  const match = /src="\.\.\/assets\/([^"]+)"/.exec(html)

  if (match?.[1] === undefined) throw new Error(`no entry script in ${app}/index.html`)

  return match[1]
}

const closure = (entry: string, seen = new Set<string>()): Set<string> => {
  if (seen.has(entry)) return seen
  seen.add(entry)

  const source = readFileSync(join(dist, "assets", entry), "utf8")

  for (const [, imported = ""] of source.matchAll(/(?:from|import)\s*"\.\/([^"]+\.js)"/g)) closure(imported, seen)

  return seen
}

const bundleSize = (app: App) => {
  const files = [...closure(chunkOf(app))]
  const sources = files.map((file) => readFileSync(join(dist, "assets", file)))

  return {
    raw: sources.reduce((sum, source) => sum + source.length, 0),
    gzip: sources.reduce((sum, source) => sum + gzipSync(source, { level: 9 }).length, 0)
  }
}

// --- Measurement helpers ------------------------------------------------------

interface Sample {
  readonly mount: number
  readonly addMany: number
  readonly removeAll: number
  readonly hoverSweep: number
  readonly scriptMs: number
  readonly heapMb: number
  readonly droppedFrames: number
  readonly longTasks: number
}

// Installed before the app's script runs. Counts frames whose gap exceeds
// 1.5 vsyncs, and long tasks (>50 ms), from page load on.
const installProbes = () => {
  const stats = { dropped: 0, longTasks: 0, last: 0 }

  const frame = (now: number) => {
    if (stats.last !== 0 && now - stats.last > 25) stats.dropped += Math.floor((now - stats.last) / 16.7) - 1
    stats.last = now
    requestAnimationFrame(frame)
  }

  requestAnimationFrame(frame)
  new PerformanceObserver((list) => {
    stats.longTasks += list.getEntries().length
  }).observe({ type: "longtask", buffered: true })
  Object.defineProperty(window, "__bench", { value: stats })
}

const readProbes = (page: Page) =>
  page.evaluate(() => {
    const stats: unknown = Object.getOwnPropertyDescriptor(window, "__bench")?.value

    return JSON.stringify(stats)
  })

const rows = (page: Page) => page.locator('[data-testid="row"]').count()

// Waits until no animation has run for `quiet` ms. Under CPU throttling an app
// can mount in batches, with frames between batches where nothing animates;
// a single "no animations" check would start the next scenario mid-mount.
const settled = (page: Page, quiet = 500) =>
  page.waitForFunction(
    (ms) =>
      new Promise<boolean>((resolve) => {
        let since = performance.now()

        const tick = () => {
          if (document.getAnimations().length > 0) since = performance.now()

          if (performance.now() - since >= ms) resolve(true)
          else requestAnimationFrame(tick)
        }

        requestAnimationFrame(tick)
      }),
    quiet,
    { timeout: 60_000 }
  )

// Playwright's click waits for the element to be stable, which hung once at 4× throttling.
const click = (page: Page, testId: string): Promise<void> =>
  page.evaluate((id) => {
    const element = document.querySelector<HTMLButtonElement>(`button[data-testid="${id}"]`)

    if (element === null) throw new Error(`no control ${id}`)

    element.click()
  }, testId)

// Time from the click to the frame after the DOM reached the expected state
// and every animation it started has finished.
const timed = async (page: Page, action: () => Promise<void>, settled: string): Promise<number> => {
  const start = await page.evaluate(() => performance.now())

  await action()
  await page.waitForFunction(settled, undefined, { timeout: 30_000, polling: "raf" })
  await page.waitForFunction(() => document.getAnimations().length === 0, undefined, {
    timeout: 30_000,
    polling: "raf"
  })

  return (await page.evaluate(() => new Promise<number>((resolve) => requestAnimationFrame(resolve)))) - start
}

const metric = (metrics: ReadonlyArray<{ readonly name: string; readonly value: number }>, name: string): number =>
  metrics.find((entry) => entry.name === name)?.value ?? 0

const sample = async (page: Page, app: App): Promise<Sample> => {
  const cdp = await page.context().newCDPSession(page)

  await cdp.send("Performance.enable")
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpuSlowdown })

  const loadStart = Date.now()

  await page.goto(`http://localhost:4330/${app}/`)
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="row"]').length === 200, undefined, {
    timeout: 30_000
  })
  await page.waitForFunction(() => document.getAnimations().length === 0, undefined, {
    timeout: 30_000,
    polling: "raf"
  })

  const mount = Date.now() - loadStart

  await settled(page)

  const addMany = await timed(
    page,
    () => click(page, "add-many"),
    "document.querySelectorAll('[data-testid=row]').length === 300"
  )

  await settled(page)

  // Sweep the pointer over the first 40 rows: one hover start and end each.
  const firstRow = await page.locator('[data-testid="row"]').first().boundingBox()
  const sweepStart = await page.evaluate(() => performance.now())

  if (firstRow !== null) {
    for (let index = 0; index < 40; index += 1) {
      await page.mouse.move(firstRow.x + 40, firstRow.y + firstRow.height * (index + 0.5))
    }
  }

  await page.mouse.move(0, 0)
  await page.waitForFunction(() => document.getAnimations().length === 0, undefined, {
    timeout: 30_000,
    polling: "raf"
  })

  const hoverSweep = (await page.evaluate(() => performance.now())) - sweepStart

  await settled(page)

  const removeAll = await timed(
    page,
    () => click(page, "remove-all"),
    "document.querySelectorAll('[data-testid=row]').length === 0"
  )

  // Collect garbage first, so the heap reading is what the app retains and
  // not wherever the collector happened to be.
  await cdp.send("HeapProfiler.collectGarbage")

  const { metrics } = await cdp.send("Performance.getMetrics")
  const probes: { readonly dropped: number; readonly longTasks: number } = JSON.parse(await readProbes(page))

  await cdp.detach()

  if ((await rows(page)) !== 0) throw new Error(`${app}: rows left after remove-all`)

  return {
    mount,
    addMany,
    removeAll,
    hoverSweep,
    scriptMs: metric(metrics, "ScriptDuration") * 1000,
    heapMb: metric(metrics, "JSHeapUsedSize") / 1_048_576,
    droppedFrames: probes.dropped,
    longTasks: probes.longTasks
  }
}

// --- Run ----------------------------------------------------------------------

const browser = await chromium.launch({ channel: "chrome" })

const samples = new Map<App, Array<Sample>>(apps.map((app) => [app, []]))

for (let run = 0; run < runs; run += 1) {
  for (const app of apps) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
    const page = await context.newPage()

    await page.addInitScript(installProbes)
    samples.get(app)?.push(
      await sample(page, app).catch((cause: Error) => {
        throw new Error(`${app}, run ${run + 1}: ${cause.message}`, { cause })
      })
    )
    await context.close()
  }

  process.stdout.write(`run ${run + 1}/${runs}\n`)
}

await browser.close()

server.close()

const quantile = (values: ReadonlyArray<number>, q: number): number => {
  const sorted = [...values].sort((a, b) => a - b)
  const position = (sorted.length - 1) * q
  const low = Math.floor(position)
  const high = Math.ceil(position)

  return (sorted[low] ?? 0) + ((sorted[high] ?? 0) - (sorted[low] ?? 0)) * (position - low)
}

const keys = [
  "mount",
  "addMany",
  "removeAll",
  "hoverSweep",
  "scriptMs",
  "heapMb",
  "droppedFrames",
  "longTasks"
] as const

const summary = Object.fromEntries(
  apps.map((app) => {
    const appSamples = samples.get(app) ?? []

    return [
      app,
      {
        bundle: bundleSize(app),
        ...Object.fromEntries(
          keys.map((key) => {
            const values = appSamples.map((entry) => entry[key])

            return [key, { median: quantile(values, 0.5), p25: quantile(values, 0.25), p75: quantile(values, 0.75) }]
          })
        )
      }
    ]
  })
)

const result = {
  date: new Date().toISOString(),
  runs,
  cpuSlowdown,
  chrome: browser.version(),
  summary
}

writeFileSync(new URL(`./results/cpu-${cpuSlowdown}.json`, import.meta.url), `${JSON.stringify(result, null, 2)}\n`)

process.stdout.write(`${JSON.stringify(result.summary, null, 2)}\n`)
