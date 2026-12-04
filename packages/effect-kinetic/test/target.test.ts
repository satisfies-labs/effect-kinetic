import { Option } from "effect"
import { describe, expect, it } from "vite-plus/test"
import {
  extendBase,
  idleFlags,
  pick,
  touchedKeys,
  type Layers,
  resolveTarget,
  startingFrom
} from "../src/internal/target.ts"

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

describe("extendBase", () => {
  it("reads only the keys the base doesn't have yet, and keeps what it has", () => {
    const read = (keys: ReadonlyArray<string>) => Object.fromEntries(keys.map((key) => [key, `read ${key}`]))

    expect(extendBase({ opacity: 0 }, ["opacity", "scale"], read)).toEqual({ opacity: 0, scale: "read scale" })
  })

  it("doesn't read the element when the base already has every key", () => {
    const base = { opacity: 0 }

    const read = () => {
      throw new Error("read the element")
    }

    expect(extendBase(base, ["opacity"], read)).toBe(base)
    expect(extendBase(base, [], read)).toBe(base)
  })
})

describe("startingFrom", () => {
  it("gives each key the starting value it knows, so Motion doesn't read the element", () => {
    expect(startingFrom({ opacity: 1, y: 0, scale: 1.1 }, { opacity: 0, y: 8 })).toEqual({
      opacity: [0, 1],
      y: [8, 0],
      scale: 1.1
    })
  })

  it("leaves keyframe arrays as given", () => {
    expect(startingFrom({ opacity: [0.5, 1] }, { opacity: 0 })).toEqual({ opacity: [0.5, 1] })
  })
})

describe("pick", () => {
  it("keeps only the named keys", () => {
    expect(pick({ x: 0, scale: 1, opacity: 0 }, ["scale"])).toEqual({ scale: 1 })
  })
})
