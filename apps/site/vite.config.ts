import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "vite-plus"

export default defineConfig({
  root: new URL(".", import.meta.url).pathname,
  plugins: [tailwindcss()],
  build: { outDir: new URL("./dist", import.meta.url).pathname, emptyOutDir: true }
})
