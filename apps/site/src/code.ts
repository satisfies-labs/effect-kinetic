// The code beside each stage is read from `motions.ts` itself, by region, so
// it can't drift from what runs.
import source from "./motions.ts?raw"

const regionPattern = /\/\/ region (\S+)\n([\s\S]*?)\/\/ endregion \1/g

const regions = new Map(
  Array.from(source.matchAll(regionPattern), ([, name = "", body = ""]) => [name, body.trimEnd()])
)

export const codeOf = (region: string): string => regions.get(region) ?? ""
