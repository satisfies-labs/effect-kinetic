import { expect, type Locator, type Page, test } from "@playwright/test"

// Motion runs `transform` and `opacity` on the Web Animations API, so no
// running animation means every target has settled. A test that asserts
// nothing moved waits for this instead of a fixed delay.
const settled = (page: Page) => page.waitForFunction(() => document.getAnimations().length === 0)

const opacity = (locator: Locator) => locator.evaluate((el) => Number(getComputedStyle(el).opacity))

const scale = (locator: Locator) => locator.evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).a)

const translateX = (locator: Locator) =>
  locator.evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41)

test.describe("exit", () => {
  test("keeps the element until the exit finishes, then reports once", async ({ page }) => {
    await page.goto("/?scenario=exit")
    const item = page.getByTestId("item")
    await expect.poll(() => opacity(item)).toBe(1)
    await page.getByRole("button", { name: "Toggle" }).click()
    // Still rendered mid-exit.
    await expect.poll(() => opacity(item)).toBeLessThan(1)
    await expect(item).toBeAttached()
    await expect(page.getByTestId("exited")).toHaveText("0")
    await expect(item).not.toBeAttached()
    await expect(page.getByTestId("exited")).toHaveText("1")
  })

  test("an interrupted exit turns around and reports nothing", async ({ page }) => {
    await page.goto("/?scenario=exit")
    const item = page.getByTestId("item")
    await expect.poll(() => opacity(item)).toBe(1)
    const toggle = page.getByRole("button", { name: "Toggle" })
    await toggle.click()
    await expect.poll(() => opacity(item)).toBeLessThan(0.9)
    const turned = await opacity(item)
    expect(turned).toBeGreaterThan(0)
    await toggle.click()
    // Animates back from where it was, not from 0.
    await expect.poll(() => opacity(item)).toBe(1)
    await settled(page)
    await expect(item).toBeAttached()
    await expect(page.getByTestId("exited")).toHaveText("0")
  })
})

test.describe("gestures", () => {
  test("hover layers over rest and returns on leave", async ({ page }) => {
    await page.goto("/?scenario=gestures")
    const button = page.getByTestId("button")
    await expect.poll(() => scale(button)).toBe(1)
    await button.hover()
    await expect.poll(() => scale(button)).toBeCloseTo(1.2, 2)
    await page.mouse.move(0, 0)
    await expect.poll(() => scale(button)).toBeCloseTo(1, 2)
  })

  test("press wins over hover and reports a successful press", async ({ page }) => {
    await page.goto("/?scenario=gestures")
    const button = page.getByTestId("button")
    await button.hover()
    await page.mouse.down()
    await expect.poll(() => scale(button)).toBeCloseTo(0.8, 2)
    await page.mouse.up()
    await expect.poll(() => scale(button)).toBeCloseTo(1.2, 2)
    await expect(page.getByTestId("presses")).toHaveText("1")
  })
})

test("reduced motion makes transforms instant and keeps opacity animated", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/?scenario=reduced")
  const slide = page.getByTestId("slide")
  await expect.poll(() => translateX(slide)).toBe(100)
  // The opacity still runs its full second.
  expect(await opacity(slide)).toBeLessThan(1)
  await expect.poll(() => opacity(slide)).toBe(1)
})

test("inView waits for the viewport", async ({ page }) => {
  await page.goto("/?scenario=inview")
  const reveal = page.getByTestId("reveal")
  await expect(reveal).toBeAttached()
  await settled(page)
  expect(await opacity(reveal)).toBe(0)
  await reveal.scrollIntoViewIfNeeded()
  await expect.poll(() => opacity(reveal)).toBe(1)
})

test("removing the element releases its listeners", async ({ page }) => {
  await page.goto("/?scenario=exit")
  const item = page.getByTestId("item")
  await expect.poll(() => opacity(item)).toBe(1)
  const errors: Array<string> = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.getByRole("button", { name: "Toggle" }).click()
  await expect(item).not.toBeAttached()
  // No animation is left running on a detached node.
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
  expect(errors).toEqual([])
})

test("a function state follows the args", async ({ page }) => {
  await page.goto("/?scenario=args")
  const bar = page.getByTestId("bar")
  await expect.poll(() => scale(bar)).toBeCloseTo(0.2, 2)
  await page.getByRole("button", { name: "Step" }).click()
  await expect.poll(() => scale(bar)).toBeCloseTo(0.6, 2)
})

test("focus follows :focus-visible", async ({ page }) => {
  await page.goto("/?scenario=focus")
  const focusable = page.getByTestId("focusable")
  // A click focuses without :focus-visible.
  await focusable.click()
  await expect(focusable).toBeFocused()
  await settled(page)
  expect(await scale(focusable)).toBeCloseTo(1, 2)
  await page.mouse.click(0, 0)
  await page.keyboard.press("Tab")
  await expect.poll(() => scale(focusable)).toBeCloseTo(1.1, 2)
  await page.keyboard.press("Tab")
  await expect.poll(() => scale(focusable)).toBeCloseTo(1, 2)
})

test("drag moves the element on its axis, applies the drag state and reports the end", async ({ page }) => {
  await page.goto("/?scenario=drag")
  const handle = page.getByTestId("handle")
  const box = await handle.boundingBox()

  if (box === null) throw new Error("no box")
  await page.mouse.move(box.x + 30, box.y + 30)
  await page.mouse.down()
  await page.mouse.move(box.x + 80, box.y + 60, { steps: 10 })
  await page.mouse.move(box.x + 130, box.y + 90, { steps: 10 })
  await expect.poll(() => scale(handle)).toBeCloseTo(1.1, 2)
  await page.mouse.up()
  await expect.poll(() => scale(handle)).toBeCloseTo(1, 2)
  expect(await handle.evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42)).toBe(0)
  expect(await translateX(handle)).toBeGreaterThan(80)
  await expect.poll(async () => Number(await page.getByTestId("dragged").textContent())).toBeGreaterThan(80)
})

test("scroll links keyframes to the element's progress", async ({ page }) => {
  await page.goto("/?scenario=scroll")
  const header = page.getByTestId("header")
  await expect.poll(() => opacity(header)).toBeCloseTo(1, 1)
  await page.evaluate(() => scrollTo(0, 200))
  await expect.poll(() => opacity(header)).toBeCloseTo(0.5, 1)
  await page.evaluate(() => scrollTo(0, 400))
  await expect.poll(() => opacity(header)).toBeCloseTo(0, 1)
})

test("inView with once: false leaves the state when the element leaves", async ({ page }) => {
  await page.goto("/?scenario=inview-repeat")
  const follow = page.getByTestId("follow")
  await follow.scrollIntoViewIfNeeded()
  await expect.poll(() => opacity(follow)).toBe(1)
  await page.evaluate(() => scrollTo(0, 0))
  await expect.poll(() => opacity(follow)).toBe(0)
})

test("pinch applies its state while two fingers move and reports the end", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "touch is driven through the Chrome DevTools Protocol")
  await page.goto("/?scenario=pinch")
  const zoom = page.getByTestId("zoom")
  const box = await zoom.boundingBox()

  if (box === null) throw new Error("no box")
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  const cdp = await page.context().newCDPSession(page)

  const touch = (type: "touchStart" | "touchMove" | "touchEnd", spread: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints:
        type === "touchEnd"
          ? []
          : [
              { x: cx - spread, y: cy, id: 1 },
              { x: cx + spread, y: cy, id: 2 }
            ]
    })

  await touch("touchStart", 40)

  for (let spread = 40; spread <= 80; spread += 5) await touch("touchMove", spread)
  await expect.poll(() => opacity(zoom)).toBeCloseTo(0.5, 1)
  await touch("touchEnd", 80)
  await expect.poll(async () => Number(await page.getByTestId("pinched").textContent())).toBeGreaterThan(1.5)
  await expect.poll(() => opacity(zoom)).toBeCloseTo(1, 1)
})

test("an entering element runs each value once, for the transition's duration", async ({ page }) => {
  // Records when the card's y first moves and when it lands, from before the
  // app mounts. FadeIn also names hover, press and exit values; naming them
  // must not replay the entrance.
  await page.addInitScript(() => {
    const marks: Array<number> = []

    const track = () => {
      const card = document.querySelector("[data-testid=card]")

      if (card !== null) {
        const y = new DOMMatrixReadOnly(getComputedStyle(card).transform).m42

        if (marks.length === 0 && y < 8) marks.push(performance.now())

        if (marks.length === 1 && y === 0) marks.push(performance.now())
        document.documentElement.dataset["entrance"] = marks.join(",")
      }

      requestAnimationFrame(track)
    }

    requestAnimationFrame(track)
  })
  await page.goto("/?scenario=enter")
  await settled(page)

  const [moved = 0, landed = 0] = (await page.evaluate(() => document.documentElement.dataset["entrance"] ?? ""))
    .split(",")
    .map(Number)

  // The transition is 1 s; a replayed entrance would take about twice that.
  expect(landed - moved).toBeGreaterThan(800)
  expect(landed - moved).toBeLessThan(1400)
})
