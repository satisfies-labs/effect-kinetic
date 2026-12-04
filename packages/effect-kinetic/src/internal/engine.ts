import { Effect, Equal, Match, Option, Predicate, Result, Stream } from "effect"
import { HtmlSubscription } from "effect/ui/html"
import {
  animate,
  type AnimationOptions,
  type AnimationPlaybackControlsWithThen,
  isHTMLElement,
  isSVGElement,
  readStyleValue,
  scroll
} from "motion"
import type { MotionKeyframes, MotionOptions, MotionState, Resolvable, ScrollEdge } from "../motion.ts"
import * as Gestures from "./gestures.ts"
import { type DragInfo, MotionReport } from "./report.ts"
import {
  extendBase,
  type Flags,
  idleFlags,
  keysOf,
  type Layers,
  resolveTarget,
  startingFrom,
  type StateKey,
  type Target,
  touchedKeys
} from "./target.ts"

const reducedMotionQuery = "(prefers-reduced-motion: reduce)"

/** The mount's args as the engine sees them: a definition's own fields, and `present` with `exit`. */
interface Args {
  readonly present?: boolean
}

// Args changes and gestures are folded separately: a render replaces the args,
// a gesture flips one flag and may report.
type Input<A> = Result.Result<Gestures.GestureEvent, A>

interface Folded<A> {
  readonly args: A
  readonly base: MotionKeyframes
  readonly flags: Flags
  readonly report: Option.Option<MotionReport>
  /** Keys a gesture or the exit has set, which fall back to the base. */
  readonly touched: ReadonlyArray<string>
}

const { Exited, Pressed, DragStarted, DragEnded, PinchEnded } = MotionReport.cases

type MaybeState<A> = Resolvable<A> | true

const resolve = <A>(state: Option.Option<MaybeState<A>>, args: A): Option.Option<MotionState> =>
  Option.flatMap(state, (given) => {
    if (given === true) return Option.none()

    return Option.some(Predicate.isFunction(given) ? given(args) : given)
  })

const resolveField = <A>(options: MotionOptions<A>, key: StateKey, args: A): Option.Option<MotionState> =>
  resolve(Option.fromUndefinedOr(options[key]), args)

const dragReport = (phase: "start" | "move" | "end", info: DragInfo): Option.Option<MotionReport> =>
  Match.value(phase).pipe(
    Match.when("start", () => Option.some(DragStarted.make({ info }))),
    Match.when("end", () => Option.some(DragEnded.make({ info }))),
    Match.orElse(() => Option.none())
  )

const applyGesture = (
  flags: Flags,
  event: Gestures.GestureEvent
): { readonly flags: Flags; readonly report: Option.Option<MotionReport> } =>
  Gestures.GestureEvent.match(event, {
    Hover: ({ active }) => ({ flags: { ...flags, hover: active }, report: Option.none() }),
    Focus: ({ active }) => ({ flags: { ...flags, focus: active }, report: Option.none() }),
    InView: ({ active }) => ({ flags: { ...flags, inView: active }, report: Option.none() }),
    Press: ({ active, success }) => ({
      flags: { ...flags, press: active },
      report: !active && success ? Option.some(Pressed.make({})) : Option.none()
    }),
    Drag: ({ phase, info }) => ({ flags: { ...flags, drag: phase !== "end" }, report: dragReport(phase, info) }),
    Pinch: ({ phase, info }) => ({
      flags: { ...flags, pinch: phase !== "end" },
      report: phase === "end" ? Option.some(PinchEnded.make({ info })) : Option.none()
    })
  })

const readStyles = (node: Element, keys: ReadonlyArray<string>): MotionKeyframes =>
  isHTMLElement(node) || isSVGElement(node)
    ? Object.fromEntries(keys.map((key) => [key, readStyleValue(node, key)]))
    : {}

// Reads a key's own value only when a gesture, the exit or a waiting rest state first names it.
const settle = <A>(
  node: Element,
  options: MotionOptions<A>,
  previous: Pick<Folded<A>, "base" | "touched">,
  next: Pick<Folded<A>, "args" | "flags" | "report">
): Folded<A> => {
  const layers = layersOf(options, next.args, previous.base)
  const touched = touchedKeys(layers, next.flags, previous.touched)
  const rest = layers.restInView && next.flags.inView ? Option.toArray(layers.rest).flatMap(keysOf) : []
  const base = extendBase(previous.base, [...touched, ...rest], (keys) => readStyles(node, keys))

  return { ...next, base, touched }
}

const fold =
  <A extends Args>(node: Element, options: MotionOptions<A>) =>
  (state: Folded<A>, input: Input<A>): Folded<A> =>
    settle(
      node,
      options,
      state,
      Result.match(input, {
        onFailure: (args) => ({
          args,
          flags: { ...state.flags, present: args.present !== false },
          report: Option.none()
        }),
        onSuccess: (event) => ({ args: state.args, ...applyGesture(state.flags, event) })
      })
    )

const layersOf = <A>(options: MotionOptions<A>, args: A, base: MotionKeyframes): Layers => ({
  base,
  rest: Option.orElse(resolveField(options, "inView", args), () => resolveField(options, "animate", args)),
  restInView: options.inView !== undefined,
  focus: resolveField(options, "focus", args),
  hover: resolveField(options, "hover", args),
  press: resolveField(options, "press", args),
  drag: resolveField(options, "drag", args),
  pinch: resolveField(options, "pinch", args),
  exit: resolveField(options, "exit", args)
})

const reducedMotion: Effect.Effect<boolean> = Effect.map(
  Effect.service(HtmlSubscription.MediaQueries),
  (queries) => queries.matches(reducedMotionQuery) === true
)

const withReducedMotion = (transition: Option.Option<AnimationOptions>, reduce: boolean): AnimationOptions =>
  Option.match(transition, {
    onNone: () => ({ reduceMotion: reduce }),
    onSome: (given) => ({ ...given, reduceMotion: given.reduceMotion ?? reduce })
  })

// Motion's `finished` never rejects: a stopped animation resolves it too.
const finished = (animation: AnimationPlaybackControlsWithThen): Effect.Effect<void> =>
  Effect.callback<void>((resume) => {
    void animation.finished.then(() => resume(Effect.void))
  })

// Ends when the animation finishes. Interruption stops it where it is, so the
// next target starts from the current values.
const animateTo = (node: Element, target: Target): Effect.Effect<void> =>
  Effect.flatMap(reducedMotion, (reduce) =>
    Effect.acquireUseRelease(
      Effect.sync(() => animate(node, target.keyframes, withReducedMotion(target.transition, reduce))),
      finished,
      (animation) => Effect.sync(() => animation.stop())
    )
  )

// The first target starts from `initial`, so Motion doesn't read the element.
const fromInitial = (target: Target, initial: Option.Option<MotionKeyframes>): Target =>
  Option.match(initial, {
    onNone: () => target,
    onSome: (from) => ({ ...target, keyframes: startingFrom(target.keyframes, from) })
  })

const sameTarget = (a: Target, b: Target): boolean =>
  a.exiting === b.exiting && Equal.equals(a.keyframes, b.keyframes) && Equal.equals(a.transition, b.transition)

const gestureInputs = <A>(
  node: Element,
  options: MotionOptions<A>
): ReadonlyArray<Stream.Stream<Gestures.GestureEvent>> => {
  const inputs: Array<Stream.Stream<Gestures.GestureEvent>> = []

  if (options.hover !== undefined) inputs.push(Gestures.hoverEvents(node))

  if (options.press !== undefined) inputs.push(Gestures.pressEvents(node, options.pressOptions ?? {}))

  if (options.focus !== undefined) inputs.push(Gestures.focusEvents(node))

  if (options.inView !== undefined) {
    const events = Gestures.inViewEvents(node, options.inViewOptions ?? {})

    // `once` (the default) keeps the first entry and stops observing.
    inputs.push(options.inViewOptions?.once === false ? events : Stream.take(events, 1))
  }

  if (options.drag !== undefined) inputs.push(Gestures.dragEvents(node, options.dragOptions ?? {}))

  if (options.pinch !== undefined) inputs.push(Gestures.pinchEvents(node, options.pinchOptions ?? {}))

  return inputs
}

const linkScroll = <A>(node: Element, options: MotionOptions<A>): Stream.Stream<never> => {
  const link = options.scroll

  if (link === undefined) return Stream.empty

  const offset: Array<ScrollEdge> = link.offset === undefined ? ["start end", "end start"] : [...link.offset]

  const follow = Effect.flatMap(
    Effect.acquireRelease(
      Effect.sync(() =>
        scroll(animate(node, link.keyframes, { ease: "linear" }), { target: node, offset, axis: link.axis ?? "y" })
      ),
      (cancel) => Effect.sync(cancel)
    ),
    () => Effect.never
  )

  // A scroll link is all movement: under reduced motion the element shows its
  // end state and doesn't follow the page.
  const settle = Effect.sync(() => animate(node, link.keyframes).complete())

  return Stream.fromEffectDrain(Effect.flatMap(reducedMotion, (reduce) => (reduce ? settle : follow))).pipe(
    Stream.scoped
  )
}

/**
 * The body of every motion mount: one Stream of inputs (args and gestures),
 * folded into flags, resolved to a target, animated with `switchMap` so the
 * latest target interrupts the running animation. It emits the reports the
 * definition asks for.
 */
export const run = <A extends Args>(
  node: Element,
  options: MotionOptions<A>,
  args: A,
  changes: Stream.Stream<A>
): Stream.Stream<MotionReport> =>
  Stream.unwrap(
    Effect.sync(() => {
      const initial = Option.fromUndefinedOr(options.initial)

      // `complete` writes the end values now. `duration: 0` would wait for
      // Motion's next frame and let the rest state paint first.
      Option.map(initial, (keyframes) => animate(node, startingFrom(keyframes, keyframes)).complete())

      const inputs = Stream.merge(
        Stream.map(changes, (next): Input<A> => Result.fail(next)),
        Stream.map(Stream.mergeAll(gestureInputs(node, options), { concurrency: 6 }), (event): Input<A> =>
          Result.succeed(event)
        )
      )

      const flags = { ...idleFlags, present: args.present !== false }

      const start = settle(
        node,
        options,
        { base: Option.getOrElse(initial, () => ({})), touched: [] },
        { args, flags, report: Option.none() }
      )

      // Consumed once: each subscription to `inputs` would attach its own
      // gesture listeners, and a second `drag` on the element steals the first.
      const animated = Stream.scan(inputs, () => start, fold(node, options)).pipe(
        Stream.map((state) => ({
          report: state.report,
          target: resolveTarget(layersOf(options, state.args, state.base), state.flags, state.touched)
        })),
        // A report is a fresh value per event, so two presses in a row both pass.
        Stream.changesWith(
          (a, b) => Option.isNone(a.report) && Option.isNone(b.report) && sameTarget(a.target, b.target)
        ),
        Stream.zipWithIndex,
        Stream.switchMap(([{ report, target }, index]) =>
          Stream.concat(
            Stream.fromIterable(Option.toArray(report)),
            Stream.fromEffect(animateTo(node, index === 0 ? fromInitial(target, initial) : target)).pipe(
              Stream.filterMap((done) => (target.exiting ? Result.succeed(Exited.make({})) : Result.fail(done)))
            )
          )
        )
      )

      return Stream.merge(animated, linkScroll(node, options))
    })
  )
