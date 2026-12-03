import { defineConfig } from "vite-plus"

// The library build. effect and motion are peer dependencies, so they stay
// imports in the output.
export default defineConfig({
  pack: {
    entry: ["src/index.ts"],
    format: ["esm"],
    dts: true,
    sourcemap: true,
    platform: "browser",
    tsconfig: "tsconfig.json",
    deps: { neverBundle: [/^effect(\/|$)/, /^motion(\/|$)/] }
  }
})
