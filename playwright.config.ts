import { defineConfig } from "@playwright/test"

const vp = "./node_modules/.bin/vp"

// Two servers: the e2e fixtures for the library's behaviors, and the site's
// production build for the pages a visitor sees.
export default defineConfig({
  testDir: "./apps/e2e/tests",
  use: { baseURL: "http://localhost:4318", channel: "chrome", trace: "retain-on-failure" },
  webServer: [
    {
      command: `${vp} -C apps/e2e build && ${vp} -C apps/e2e preview --port 4318 --strictPort`,
      url: "http://localhost:4318",
      reuseExistingServer: false
    },
    {
      command: `${vp} -C apps/site build && ${vp} -C apps/site preview --port 4319 --strictPort`,
      url: "http://localhost:4319",
      reuseExistingServer: false
    }
  ]
})
