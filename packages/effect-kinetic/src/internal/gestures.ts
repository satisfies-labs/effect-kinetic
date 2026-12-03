import { Effect, Queue, Schema, Stream } from "effect"
import { drag, hover, inView, pinch, type PinchOptions, press } from "motion"
import type { DragGestureOptions, InViewOptions, PressOptions } from "../motion.ts"
import { DragInfo, PinchReport } from "./report.ts"

const Phase = Schema.Literals(["start", "move", "end"])

/** A change of one gesture's state, with what Motion reported about it. */
export const GestureEvent = Schema.TaggedUnion({
  Hover: { active: Schema.Boolean },
  Press: { active: Schema.Boolean, success: Schema.Boolean },
  Focus: { active: Schema.Boolean },
  InView: { active: Schema.Boolean },
  Drag: { phase: Phase, info: DragInfo },
  Pinch: { phase: Phase, info: PinchReport }
})

export type GestureEvent = typeof GestureEvent.Type

const { Hover, Press, Focus, InView, Drag, Pinch } = GestureEvent.cases

// Motion's gesture functions return their own cancel function. Releasing it
// with the Stream's Scope removes every listener when the element goes.
const fromCancel = (subscribe: (emit: (event: GestureEvent) => void) => VoidFunction): Stream.Stream<GestureEvent> =>
  Stream.callback<GestureEvent>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => subscribe((event) => Queue.offerUnsafe(queue, event))),
      (cancel) => Effect.sync(cancel)
    )
  )

export const hoverEvents = (node: Element): Stream.Stream<GestureEvent> =>
  fromCancel((emit) =>
    hover(node, () => {
      emit(Hover.make({ active: true }))

      return () => emit(Hover.make({ active: false }))
    })
  )

export const pressEvents = (node: Element, options: PressOptions): Stream.Stream<GestureEvent> =>
  fromCancel((emit) =>
    press(
      node,
      () => {
        emit(Press.make({ active: true, success: false }))

        return (_, { success }) => emit(Press.make({ active: false, success }))
      },
      options
    )
  )

export const inViewEvents = (node: Element, options: InViewOptions): Stream.Stream<GestureEvent> =>
  fromCancel((emit) =>
    inView(
      node,
      () => {
        emit(InView.make({ active: true }))

        return () => emit(InView.make({ active: false }))
      },
      options
    )
  )

// Motion has no focus gesture. Like its `whileFocus`, this follows
// `:focus-visible`, so a mouse click on a button doesn't trigger it.
export const focusEvents = (node: Element): Stream.Stream<GestureEvent> =>
  Stream.merge(
    Stream.fromEventListener<FocusEvent>(node, "focus").pipe(
      Stream.filter(() => node.matches(":focus-visible")),
      Stream.map(() => Focus.make({ active: true }))
    ),
    Stream.fromEventListener<FocusEvent>(node, "blur").pipe(Stream.map(() => Focus.make({ active: false })))
  )

export const dragEvents = (node: Element, options: DragGestureOptions): Stream.Stream<GestureEvent> =>
  fromCancel((emit) =>
    drag(node, {
      ...options,
      onStart: (_, info) => emit(Drag.make({ phase: "start", info })),
      onMove: (_, info) => emit(Drag.make({ phase: "move", info })),
      onEnd: (_, info) => emit(Drag.make({ phase: "end", info }))
    })
  )

export const pinchEvents = (node: Element, options: PinchOptions): Stream.Stream<GestureEvent> =>
  fromCancel((emit) =>
    pinch(
      node,
      () => ({
        onPinch: (_, info) => emit(Pinch.make({ phase: "move", info })),
        onComplete: (_, info) => emit(Pinch.make({ phase: "end", info }))
      }),
      options
    )
  )
