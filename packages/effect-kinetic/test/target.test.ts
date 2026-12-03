import { Option } from "effect"
import { describe, expect, it } from "vite-plus/test"
import { baseKeys, baseOf, idleFlags, pick, touchedKeys, type Layers, resolveTarget } from "../src/internal/target.ts"

const layers: Layers = {
  base: { opacity: 0, scale: 1 },
  rest: Option.some({ opacity: 1, transition: { duration: 0.3 } }),
  restInView: false,
  focus: Option.none(),
  hover: Option.some({ scale: 1.05, transition: { duration: 0.15 } }),
  press: Option.some({ scale: 0.95 }),
  drag: Option.none(),
  pinch: Option.none(),
  exit: Option.some({ opacity: 0, transition: { duration: 0.2 } })
}

describe("resolveTarget", () => {
  it("is the rest state at rest", () => {
    expect(resolveTarget(layers, idleFlags, [])).toEqual({
      keyframes: { opacity: 1 },
      transition: Option.some({ duration: 0.3 }),
      exiting: false
    })
  })

  it("layers hover over rest, with hover's transition", () => {
    expect(resolveTarget(layers, { ...idleFlags, hover: true }, ["scale"])).toEqual({
      keyframes: { opacity: 1, scale: 1.05 },
      transition: Option.some({ duration: 0.15 }),
      exiting: false
    })
  })

  it("lets press win over hover and keeps the last transition given", () => {
    expect(resolveTarget(layers, { ...idleFlags, hover: true, press: true }, ["scale"])).toEqual({
      keyframes: { opacity: 1, scale: 0.95 },
      transition: Option.some({ duration: 0.15 }),
      exiting: false
    })
  })

  it("lets exit win over every gesture", () => {
    expect(
      resolveTarget(layers, { ...idleFlags, hover: true, press: true, present: false }, ["scale", "opacity"])
    ).toEqual({
      keyframes: { opacity: 0, scale: 0.95 },
      transition: Option.some({ duration: 0.2 }),
      exiting: true
    })
  })

  it("holds the rest state back until the element is in view when the rest waits for it", () => {
    const inView = { ...layers, restInView: true }

    expect(resolveTarget(inView, idleFlags, []).keyframes).toEqual({ opacity: 0, scale: 1 })
    expect(resolveTarget(inView, { ...idleFlags, inView: true }, []).keyframes).toEqual({ opacity: 1 })
  })

  it("returns a touched value to the base when its gesture ends", () => {
    expect(resolveTarget({ ...layers, rest: Option.none() }, idleFlags, ["scale"]).keyframes).toEqual({ scale: 1 })
  })

  it("leaves untouched base values out, so they don't restart moving transforms", () => {
    expect(resolveTarget(layers, idleFlags, []).keyframes).toEqual({ opacity: 1 })
  })

  it("does not report exiting for a definition without exit", () => {
    expect(resolveTarget({ ...layers, exit: Option.none() }, { ...idleFlags, present: false }, []).exiting).toBe(false)
  })
})

describe("baseOf", () => {
  it("prefers initial over the element's own value, so a waiting rest state starts from initial", () => {
    expect(baseOf({ opacity: 1, y: 0 }, Option.some({ opacity: 0 }))).toEqual({ opacity: 0, y: 0 })
  })
})

describe("baseKeys", () => {
  it("is empty when initial names every key, so the mount reads no computed style", () => {
    expect(baseKeys([{ opacity: 1 }, { opacity: 0.5 }], Option.some({ opacity: 0 }))).toEqual([])
  })

  it("lists each key a state names and initial doesn't, once", () => {
    expect(
      baseKeys([{ opacity: 1 }, { scale: 1.1, opacity: 0.8, transition: { duration: 0.1 } }], Option.none())
    ).toEqual(["opacity", "scale"])
  })
})

describe("touchedKeys", () => {
  it("adds the keys of every active gesture layer to the keys already touched", () => {
    expect(touchedKeys(layers, { ...idleFlags, hover: true }, [])).toEqual(["scale"])
  })

  it("keeps keys a gesture touched after it ends, so the value returns to the base", () => {
    expect(touchedKeys(layers, idleFlags, ["scale"])).toEqual(["scale"])
  })

  it("counts the rest state only while it waits for the viewport", () => {
    expect(touchedKeys(layers, idleFlags, [])).toEqual([])
    expect(touchedKeys({ ...layers, restInView: true }, idleFlags, [])).toEqual([])
  })
})

describe("pick", () => {
  it("keeps only the named keys", () => {
    expect(pick({ x: 0, scale: 1, opacity: 0 }, ["scale"])).toEqual({ scale: 1 })
  })
})
