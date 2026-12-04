import { svelte } from "@sveltejs/vite-plugin-svelte"
import vue from "@vitejs/plugin-vue"
import { defineConfig } from "vite-plus"

const at = (path: string) => new URL(path, import.meta.url).pathname

const apps = ["vanilla", "react", "vue", "svelte", "plain", "kinetic"]

// Production builds of every app, minified, so the harness measures what
// users would ship.
export default defineConfig({
  root: at("./apps"),
  base: "./",
  plugins: [vue(), svelte()],
  oxc: { jsx: { runtime: "automatic" } },
  build: {
    outDir: at("./dist"),
    emptyOutDir: true,
    rolldownOptions: {
      input: Object.fromEntries(apps.map((app) => [app, at(`./apps/${app}/index.html`)]))
    }
  }
})
