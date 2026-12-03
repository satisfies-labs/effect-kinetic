import { defineConfig } from "vite-plus"

export default defineConfig({
  root: new URL("./fixtures", import.meta.url).pathname,
  build: { outDir: new URL("./dist", import.meta.url).pathname, emptyOutDir: true }
})
