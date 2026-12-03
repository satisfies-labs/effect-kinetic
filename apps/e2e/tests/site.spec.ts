import { expect, type Page, test } from "@playwright/test"

// Drives the demo page's production build as a visitor would. Each stage must
// react, and its report must reach the log.

const log = (page: Page) =>
  page
    .getByRole("list")
    .filter({ has: page.getByText(/reported|No reports yet/) })
    .last()

test.use({ baseURL: "http://localhost:4319" })

const pageErrors = new WeakMap<Page, ReadonlyArray<string>>()

test.beforeEach(async ({ page }) => {
  const errors: Array<string> = []

  page.on("pageerror", (error) => errors.push(error.message))
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text())
  })
  await page.goto("/")
  test.info().annotations.push({ type: "errors", description: "checked after each test" })
  pageErrors.set(page, errors)
})

test.afterEach(({ page }) => {
  expect(pageErrors.get(page) ?? []).toEqual([])
})

test("a dismissed toast exits and is reported", async ({ page }) => {
  await page.getByRole("button", { name: "Show toast" }).click()
  await page.getByRole("button", { name: /^Dismiss/ }).click()
  await expect(page.getByRole("button", { name: /^Dismiss/ })).toHaveCount(0)
  await expect(log(page)).toContainText("AnimateToast reported Exited")
})

test("the dialog closes after its popup exits", async ({ page }) => {
  await page.getByRole("button", { name: "Open settings" }).click()
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible()
  await page.getByRole("button", { name: "Close" }).click()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await expect(log(page)).toContainText("AnimatePopup reported Exited")
})

test("a removed row collapses and is reported", async ({ page }) => {
  await page.getByRole("button", { name: 'Remove "Rename the release branch"' }).click()
  await expect(page.getByText("Rename the release branch")).toHaveCount(0)
  await expect(log(page)).toContainText("AnimateRow reported Exited")
})

test("the meter follows its value", async ({ page }) => {
  const meter = page.getByRole("meter", { name: "Progress" })

  await page.getByRole("button", { name: "Add 25%" }).click()
  await expect(meter).toHaveAttribute("aria-valuenow", "50")
  await expect
    .poll(() => meter.locator("div").evaluate((bar) => new DOMMatrixReadOnly(getComputedStyle(bar).transform).a))
    .toBeCloseTo(0.5, 2)
})

test("a press released after the hold is reported, a quick press is not", async ({ page }) => {
  const button = page.getByRole("button", { name: "Hold to confirm" })

  // Motion reports the press when it is released, as succeeded or not.
  await button.click()
  await expect(page.getByText("confirmed 0×")).toBeVisible()

  // A held press is cancelled if the pointer moves more than a few pixels, so
  // press at the centre and let the hover scale settle before pressing.
  await button.scrollIntoViewIfNeeded()

  const box = await button.boundingBox()

  if (box === null) throw new Error("the button has no box")
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.waitForFunction(() => document.getAnimations().length === 0, undefined, { polling: "raf" })
  await page.mouse.down()
  // The hold is 0.6 s; wait on the page clock to pass it, not a fixed sleep.
  const pressedAt = await page.evaluate(() => performance.now())

  await page.waitForFunction((start) => performance.now() - start > 700, pressedAt, { polling: "raf" })
  await page.mouse.up()
  await expect(page.getByText("confirmed 1×")).toBeVisible()
})

test("the header navigates to the benchmarks without a page load, and back", async ({ page }) => {
  const nav = page.getByRole("navigation", { name: "Site" })

  await expect(page).toHaveTitle("Stages · effect-kinetic")
  await nav.getByRole("link", { name: "Benchmarks" }).click()
  await expect(page).toHaveURL(/\/bench$/)
  await expect(page).toHaveTitle("Benchmarks · effect-kinetic")
  await expect(nav.getByRole("link", { name: "Benchmarks" })).toHaveAttribute("aria-current", "page")
  await page.goBack()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Motion for effect/ui.")
})

test("the benchmark tabs switch profiles from the keyboard", async ({ page }) => {
  await page.goto("/bench")
  await expect(page.getByRole("tab", { selected: true })).toContainText("This machine")
  await page.getByRole("tab", { name: /This machine/ }).focus()
  await page.keyboard.press("ArrowRight")
  await page.keyboard.press("Enter")
  await expect(page.getByRole("tab", { selected: true })).toContainText("Slow device")
  await expect(page.getByRole("tabpanel")).toContainText("CPU throttled 4×")
})

test("an unknown address shows the not-found page inside the shell", async ({ page }) => {
  await page.goto("/nope")
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("No page here.")
  await expect(page.getByRole("navigation", { name: "Site" })).toBeVisible()
})

test("the reveal line appears when scrolled into view", async ({ page }) => {
  const line = page.getByText("Revealed when 60% visible.")

  await line.scrollIntoViewIfNeeded()
  await expect.poll(() => line.evaluate((element) => Number(getComputedStyle(element).opacity))).toBe(1)
})
