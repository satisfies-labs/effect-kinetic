/**
 * Motion (motion.dev) animations for `effect/ui` elements, as mounts.
 *
 * `defineMotion(name, options)` returns a mount factory. Define it once at
 * module level, like a Command, and give what it issues to an element's
 * `onMount`. An element takes one mount, so one definition carries every
 * behavior of its element: enter, exit, gestures, viewport and scroll.
 *
 * **States**
 *
 * A state is what Motion's `animate` takes as keyframes, plus an optional
 * `transition` that reaches it. Several states can apply at once. The one
 * with the highest priority wins each value, in Motion's order: `animate`
 * (or `inView`), `focus`, `hover`, `press`, `drag`, `pinch`, `exit`. When a
 * gesture ends, its values return to the next active state, or to the
 * element's value from before the mount started.
 *
 * A state may be a function of the mount's args, so the Model can drive it.
 * When the args change, the element animates to the new target from wherever
 * it is.
 *
 * **Exit**
 *
 * The mount's Scope closes when the element is removed, too late to animate
 * out. A definition with `exit` takes a `present` arg instead: the view keeps
 * the element rendered with `present: false`, the element animates to `exit`,
 * and the mount reports `Exited` once it gets there. `update` then drops the
 * element. An exit that the next render interrupts with `present: true`
 * reports nothing, so a stale exit never removes an element shown again.
 *
 * **Reduced motion**
 *
 * Under `prefers-reduced-motion: reduce`, transforms and layout values jump
 * to their target and opacity and colors still animate, as Motion does for
 * its components. The preference is read from `HtmlSubscription.MediaQueries`,
 * which `BrowserHost` provides. Opt out per state with
 * `transition: { reduceMotion: false }`.
 *
 * @since 0.1.0
 */
import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import type { Command } from "effect/ui"
import type {
  AnimationOptions,
  DOMKeyframesDefinition,
  DragOptions,
  PinchOptions,
  PressOptions as MotionPressOptions
} from "motion"
import { run } from "./internal/engine.ts"

/**
 * Style values Motion animates: CSS properties, independent transforms such
 * as `x` and `scale`, SVG attributes and CSS variables.
 *
 * @category models
 * @since 0.1.0
 */
export type MotionKeyframes = Omit<DOMKeyframesDefinition, "transition" | "transitionEnd">

/**
 * A visual state: style values and the transition that reaches them.
 *
 * @category models
 * @since 0.1.0
 */
export interface MotionState extends MotionKeyframes {
  readonly transition?: AnimationOptions
}

/**
 * A state, or a function from the mount's args to a state.
 *
 * @category models
 * @since 0.1.0
 */
export type Resolvable<Args> = MotionState | ((args: Args) => MotionState)

/**
 * Options of the press gesture: Motion's own `PressOptions` (`count`,
 * `countTimeout`, `hold`, `repeat`), with every duration in seconds.
 *
 * @category models
 * @since 0.1.0
 */
export type PressOptions = MotionPressOptions

type MarginValue = `${number}${"px" | "%"}`

/**
 * Options of the viewport gesture, as Motion's `inView`.
 *
 * @category models
 * @since 0.1.0
 */
export interface InViewOptions {
  /** Grows or shrinks the viewport, as `rootMargin`, such as `"0px 0px -20% 0px"`. */
  readonly margin?:
    | MarginValue
    | `${MarginValue} ${MarginValue}`
    | `${MarginValue} ${MarginValue} ${MarginValue}`
    | `${MarginValue} ${MarginValue} ${MarginValue} ${MarginValue}`
  /** How much of the element must be visible: `"some"`, `"all"` or a ratio. */
  readonly amount?: "some" | "all" | number
  /**
   * `true` (the default) keeps the `inView` state once reached. `false`
   * leaves it when the element leaves the viewport.
   */
  readonly once?: boolean
}

/**
 * Options of the drag gesture, as Motion's `drag`, without the callbacks and
 * motion values: the mount reports drags as results instead.
 *
 * @category models
 * @since 0.1.0
 */
export type DragGestureOptions = Omit<DragOptions, "onStart" | "onMove" | "onEnd" | "x" | "y">

type Edge = "start" | "end" | "center" | `${number}${"px" | "vw" | "vh" | "%"}` | `${number}` | number

/**
 * A scroll-linked animation: `keyframes` follow the element's progress
 * through the window between the two `offset` intersections.
 *
 * @category models
 * @since 0.1.0
 */
export interface ScrollLink {
  readonly keyframes: MotionKeyframes
  /** Where tracking starts and ends, as Motion's `scroll`. `["start end", "end start"]` by default. */
  readonly offset?: ReadonlyArray<ScrollEdge>
  readonly axis?: "x" | "y"
}

/**
 * One end of a scroll link's range: an edge of the element, `"<element> <viewport>"`, or `[element, viewport]` ratios.
 *
 * @category models
 * @since 0.1.0
 */
export type ScrollEdge = Edge | `${Edge} ${Edge}` | [number, number]

import { MotionReport } from "./internal/report.ts"

export { DragInfo, MotionReport, PinchReport } from "./internal/report.ts"

type RestOptions<Args> =
  | { readonly animate?: Resolvable<Args>; readonly inView?: never; readonly scroll?: never }
  | { readonly inView: Resolvable<Args>; readonly animate?: never; readonly scroll?: never }
  | { readonly scroll: ScrollLink; readonly animate?: never; readonly inView?: never }

interface GestureOptions<Args> {
  readonly initial?: MotionKeyframes
  readonly focus?: Resolvable<Args>
  readonly hover?: Resolvable<Args>
  readonly press?: Resolvable<Args>
  /** `true` makes the element draggable without a drag state. */
  readonly drag?: Resolvable<Args> | true
  /** `true` makes the element pinchable without a pinch state. */
  readonly pinch?: Resolvable<Args> | true
  readonly pressOptions?: PressOptions
  readonly inViewOptions?: InViewOptions
  readonly dragOptions?: DragGestureOptions
  readonly pinchOptions?: PinchOptions
}

/**
 * The options of `defineMotion`.
 *
 * **Details**
 *
 * - `args`: Schema fields for values the view passes, read by function
 *   states.
 * - `initial`: written without animating before the element first paints.
 * - `animate`: the rest state, animated to when the mount starts and whenever
 *   it resolves to another target.
 * - `inView`: a rest state reached when the element enters the viewport,
 *   instead of `animate`.
 * - `focus`, `hover`, `press`, `drag`, `pinch`: applied while the gesture is
 *   active. `hover` ignores touch. `focus` follows `:focus-visible`.
 * - `exit`: adds the `present` arg, see the module docs.
 * - `scroll`: links keyframes to scroll progress. Exclusive with `animate`,
 *   `inView` and `exit`, which would fight it for the same values.
 * - `pressOptions`, `inViewOptions`, `dragOptions`, `pinchOptions`: the
 *   gesture's Motion options.
 *
 * @category models
 * @since 0.1.0
 */
export type MotionOptions<Args> = RestOptions<Args> &
  GestureOptions<Args> & {
    readonly exit?: Resolvable<Args>
  }

type StateKey = "animate" | "inView" | "focus" | "hover" | "press" | "drag" | "pinch" | "exit"

type KnownKey = keyof MotionKeyframes | "transition"

// CSS variables give `MotionKeyframes` an index signature, which turns off
// the excess property check on an inferred object. These put it back, so a
// misspelled style is a compile error rather than a silent no-op.
type Strict<S> = { readonly [K in Exclude<keyof S, KnownKey>]: K extends `--${string}` ? S[K] : never }

type Checked<S> = S extends true
  ? S
  : S extends (...args: infer P) => infer R
    ? (...args: P) => R & Strict<R>
    : S & Strict<S>

type OptionKey = keyof GestureOptions<never> | StateKey | "scroll" | "args"

type CheckStates<O> = {
  readonly [K in keyof O]: K extends StateKey ? Checked<O[K]> : K extends OptionKey ? O[K] : never
}

const Present = { present: Schema.Boolean }

type WithPresent<In extends Schema.Struct.Fields> = In & typeof Present

/**
 * Defines a mount that animates its element with Motion.
 *
 * **Details**
 *
 * Without `exit`, `drag`, `press` or `pinch`, the mount reports nothing and
 * goes straight into `onMount`. Otherwise its result is a `MotionReport`,
 * which the view maps to a message with `Mount.map`.
 *
 * **Example** (A card that enters and lifts on hover)
 *
 * ```ts
 * import { defineMotion } from "@satisfies-labs/effect-kinetic"
 *
 * export const AnimateCard = defineMotion("AnimateCard", {
 *   initial: { opacity: 0, y: 8 },
 *   animate: { opacity: 1, y: 0, transition: { duration: 0.2 } },
 *   hover: { y: -2, transition: { duration: 0.15 } }
 * })
 *
 * // In a view: `h.article.onMount(AnimateCard())`
 * ```
 *
 * @category constructors
 * @since 0.1.0
 */
export function defineMotion<
  const In extends Schema.Struct.Fields = {},
  const O extends MotionOptions<Command.ArgsOf<In>> & {
    readonly exit?: never
    readonly press?: never
    readonly drag?: never
    readonly pinch?: never
  } = {}
>(
  name: string,
  options: O & CheckStates<O> & { readonly args?: In }
): Mount.Factory<Command.ArgsOf<In>, Component.Noop, Element>
export function defineMotion<
  const In extends Schema.Struct.Fields = {},
  const O extends MotionOptions<Command.ArgsOf<In>> & { readonly exit?: never } = never
>(
  name: string,
  options: O & CheckStates<O> & { readonly args?: In }
): Mount.Factory<Command.ArgsOf<In>, MotionReport, Element>
export function defineMotion<
  const In extends Schema.Struct.Fields = {},
  const O extends MotionOptions<Command.ArgsOf<WithPresent<In>>> & {
    readonly exit: Resolvable<Command.ArgsOf<WithPresent<In>>>
    readonly scroll?: never
  } = never
>(
  name: string,
  options: O & CheckStates<O> & { readonly args?: In }
): Mount.Factory<Command.ArgsOf<WithPresent<In>>, MotionReport, Element>
export function defineMotion<In extends Schema.Struct.Fields>(
  name: string,
  options: MotionOptions<object> & { readonly args?: In }
):
  | Mount.Factory<Command.ArgsOf<In>, Component.Noop, Element>
  | Mount.Factory<Command.ArgsOf<In>, MotionReport, Element>
  | Mount.Factory<Command.ArgsOf<WithPresent<In>>, MotionReport, Element> {
  if (options.exit !== undefined) {
    const fields: WithPresent<In> = Object.assign({}, options.args, Present)

    return Mount.makeStream(name, { args: fields }, (node: Element, args, changes) => run(node, options, args, changes))
  }

  const fields: In = Object.assign({}, options.args)

  if (options.press !== undefined || options.drag !== undefined || options.pinch !== undefined) {
    return Mount.makeStream(name, { args: fields }, (node: Element, args, changes) => run(node, options, args, changes))
  }

  return Mount.make(name, { args: fields }, (node: Element, args, changes) =>
    Stream.runDrain(run(node, options, args, changes)).pipe(Effect.as(Component.noop))
  )
}
