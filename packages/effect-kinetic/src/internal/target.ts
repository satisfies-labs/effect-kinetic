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

/** Every state a definition can name, lowest priority first, in Motion's order. */
export const stateKeys = ["animate", "inView", "focus", "hover", "press", "drag", "pinch", "exit"] as const

export type StateKey = (typeof stateKeys)[number]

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

// The gesture and exit layers that apply, lowest priority first, as Motion
// orders `whileFocus`, `whileHover`, `whileTap`, `whileDrag`, `whilePinch`, `exit`.
const activeGestures = (layers: Layers, flags: Flags): ReadonlyArray<MotionState> =>
  [
    when(flags.focus, layers.focus),
    when(flags.hover, layers.hover),
    when(flags.press, layers.press),
    when(flags.drag, layers.drag),
    when(flags.pinch, layers.pinch),
    when(!flags.present, layers.exit)
  ].flatMap(Option.toArray)

// The rest state (`animate` or `whileInView`) sits under every gesture.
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

const keysOf = (state: MotionState): ReadonlyArray<string> => Object.keys(state).filter((key) => key !== "transition")

// Keys a gesture or the exit has named so far. Their base value has to be in
// the target, so an ended gesture returns there; keys no gesture touched are
// left out, because naming a transform already at its target still restarts
// the element's accelerated transform group.
export const touchedKeys = (layers: Layers, flags: Flags, previous: ReadonlyArray<string>): ReadonlyArray<string> => [
  ...new Set([...previous, ...activeGestures(layers, flags).flatMap(keysOf)])
]

export const pick = (keyframes: MotionKeyframes, keys: ReadonlyArray<string>): MotionKeyframes =>
  Object.fromEntries(Object.entries(keyframes).filter(([key]) => keys.includes(key)))

// A value `initial` names is where the element starts, so it is also where a
// waiting rest state or an ended gesture returns before anything else applies.
export const baseOf = (own: MotionKeyframes, initial: Option.Option<MotionKeyframes>): MotionKeyframes => ({
  ...own,
  ...Option.getOrElse(initial, () => ({}))
})

// Reading a computed style forces a style recalculation, so the mount reads
// only the keys `initial` doesn't already give a starting value.
export const baseKeys = (
  states: ReadonlyArray<MotionState>,
  initial: Option.Option<MotionKeyframes>
): ReadonlyArray<string> => {
  const given = Option.match(initial, { onNone: () => new Set<string>(), onSome: (keys) => new Set(Object.keys(keys)) })
  const keys = new Set(states.flatMap((state) => Object.keys(state)))

  return [...keys].filter((key) => key !== "transition" && !given.has(key))
}
