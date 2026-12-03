import { defineConfig } from "vite-plus"

const at = (path: string) => new URL(path, import.meta.url).pathname

// Production builds of the three apps, minified, so the harness measures what
// users would ship.
export default defineConfig({
  root: at("./apps"),
  base: "./",
  oxc: { jsx: { runtime: "automatic" } },
  build: {
    outDir: at("./dist"),
    emptyOutDir: true,
    rolldownOptions: {
      input: {
        vanilla: at("./apps/vanilla/index.html"),
        react: at("./apps/react/index.html"),
        kinetic: at("./apps/kinetic/index.html")
      }
    }
  }
})
