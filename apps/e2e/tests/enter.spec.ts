import { expect, test } from "@playwright/test"

// Records the card's opacity once per frame, after that frame painted, from
// before the app mounts it.
const sampleOpacity = () => {
  const samples: Array<number> = []

  const tick = () => {
    setTimeout(() => {
      const card = document.querySelector("[data-testid=card]")

      if (card !== null) samples.push(Number(getComputedStyle(card).opacity))
      document.documentElement.dataset["samples"] = samples.join(",")
    }, 0)
    requestAnimationFrame(tick)
  }

  requestAnimationFrame(tick)
}

test("enter animates from the initial state without painting the rest state first", async ({ page }) => {
  await page.addInitScript(sampleOpacity)
  await page.goto("/")
  const card = page.getByTestId("card")
  await expect.poll(() => card.evaluate((el) => getComputedStyle(el).opacity)).toBe("1")
  const recorded = await page.evaluate(() => document.documentElement.dataset["samples"] ?? "")
  const samples = recorded.split(",").map(Number)
  expect(samples[0]).toBe(0)
  expect(samples.some((o) => o > 0 && o < 1)).toBe(true)
})
