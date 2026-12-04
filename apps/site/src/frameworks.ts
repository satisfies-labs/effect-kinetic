import jsfb from "../../../benchmarks/results/effect-ui-jsfb.json"

// The Effect team's js-framework-benchmark results, transcribed in
// benchmarks/results/effect-ui-jsfb.json from their README. Ratios are
// computed here, so the page shows nothing the source doesn't.

export type Framework = keyof typeof jsfb.scriptMs

export const frameworks: ReadonlyArray<{ readonly id: Framework; readonly name: string }> = [
  { id: "vanilla", name: "Vanilla JS" },
  { id: "solid", name: "Solid" },
  { id: "svelte", name: "Svelte" },
  { id: "vue", name: "Vue" },
  { id: "effect-ui", name: "Effect UI" },
  { id: "react", name: "React" }
]

export const source = jsfb

/** Geometric mean, over the nine operations, of a framework's script time over vanilla JS's. */
export const geomean = (framework: Framework): number => {
  const base = jsfb.scriptMs.vanilla
  const values = jsfb.scriptMs[framework]
  const logs = values.map((value, index) => Math.log(value / (base[index] ?? value)))

  return Math.exp(logs.reduce((sum, log) => sum + log, 0) / logs.length)
}
