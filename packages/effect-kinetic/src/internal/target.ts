import { Option } from "effect"
import type { AnimationOptions } from "motion"
import type { MotionKeyframes, MotionState } from "../motion.ts"

/** The states of one element, already resolved from its args. `Option.none()` where a definition leaves a state out. */
export interface Layers {
  /** What a gesture returns to when nothing else names a value. */
  readonly base: MotionKeyframes
  readonly rest: Option.Option<MotionState>
  /** Whether `rest` waits for the element to enter the viewport. */
  readonly restInView: boolean
  readonly focus: Option.Option<MotionState>
  readonly hover: Option.Option<MotionState>
  readonly press: Option.Option<MotionState>
  readonly drag: Option.Option<MotionState>
  readonly pinch: Option.Option<MotionState>
  readonly exit: Option.Option<MotionState>
}

export type StateKey = "animate" | "inView" | "focus" | "hover" | "press" | "drag" | "pinch" | "exit"

export interface Flags {
  readonly present: boolean
  readonly inView: boolean
  readonly focus: boolean
  readonly hover: boolean
  readonly press: boolean
  readonly drag: boolean
  readonly pinch: boolean
}

export const idleFlags: Flags = {
  present: true,
  inView: false,
  focus: false,
  hover: false,
  press: false,
  drag: false,
  pinch: false
}

export interface Target {
  readonly keyframes: MotionKeyframes
  readonly transition: Option.Option<AnimationOptions>
  readonly exiting: boolean
}

const when = (active: boolean, state: Option.Option<MotionState>): Option.Option<MotionState> =>
  active ? state : Option.none()

// Lowest priority first, as Motion orders `whileFocus`, `whileHover`,
// `whileTap`, `whileDrag`, `whilePinch`, `exit`.
const activeGestures = (layers: Layers, flags: Flags): ReadonlyArray<MotionState> =>
  [
    when(flags.focus, layers.focus),
    when(flags.hover, layers.hover),
    when(flags.press, layers.press),
    when(flags.drag, layers.drag),
    when(flags.pinch, layers.pinch),
    when(!flags.present, layers.exit)
  ].flatMap(Option.toArray)

const active = (layers: Layers, flags: Flags): ReadonlyArray<MotionState> => [
  ...Option.toArray(when(!layers.restInView || flags.inView, layers.rest)),
  ...activeGestures(layers, flags)
]

const withoutTransition = (state: MotionState): MotionKeyframes =>
  Object.fromEntries(Object.entries(state).filter(([key]) => key !== "transition"))

// `touched` names the keys a gesture or the exit has set so far: only those
// fall back to the base. See `touchedKeys`.
export const resolveTarget = (layers: Layers, flags: Flags, touched: ReadonlyArray<string>): Target => {
  const states = active(layers, flags)
  const base = layers.restInView && !flags.inView ? layers.base : pick(layers.base, touched)
  const keyframes: MotionKeyframes = Object.assign({}, base, ...states.map(withoutTransition))
  // The top layer that names a transition wins, so a press with none keeps the hover's.
  const transition = Option.fromUndefinedOr(states.findLast((state) => state.transition !== undefined)?.transition)

  return { keyframes, transition, exiting: Option.isSome(layers.exit) && !flags.present }
}

export const keysOf = (state: MotionState): ReadonlyArray<string> =>
  Object.keys(state).filter((key) => key !== "transition")

// Keys a gesture or the exit has named so far. Their base value has to be in
// the target, so an ended gesture returns there; keys no gesture touched are
// left out, because naming a transform already at its target still restarts
// the element's accelerated transform group.
export const touchedKeys = (layers: Layers, flags: Flags, previous: ReadonlyArray<string>): ReadonlyArray<string> => [
  ...new Set([...previous, ...activeGestures(layers, flags).flatMap(keysOf)])
]

export const pick = (keyframes: MotionKeyframes, keys: ReadonlyArray<string>): MotionKeyframes =>
  Object.fromEntries(Object.entries(keyframes).filter(([key]) => keys.includes(key)))

// Reading a computed style forces a style recalculation, so only missing keys are read.
export const extendBase = (
  base: MotionKeyframes,
  keys: ReadonlyArray<string>,
  read: (keys: ReadonlyArray<string>) => MotionKeyframes
): MotionKeyframes => {
  const missing = keys.filter((key) => !Object.hasOwn(base, key))

  return missing.length === 0 ? base : { ...base, ...read(missing) }
}

// A `[from, to]` pair stops Motion from reading the element to find where a value starts.
export const startingFrom = (keyframes: MotionKeyframes, from: MotionKeyframes): MotionKeyframes => {
  const starts = new Map(Object.entries(from))

  return Object.fromEntries(
    Object.entries(keyframes).map(([key, to]) => {
      const start = starts.get(key)

      return Array.isArray(to) || start === undefined ? [key, to] : [key, [start, to]]
    })
  )
}
