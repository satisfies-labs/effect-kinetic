// Leaf module: the engine and the public module both read these schemas, and
// keeping them here avoids an import cycle through `motion.ts`.
import { Schema } from "effect"

const Point = Schema.Struct({ x: Schema.Number, y: Schema.Number })

/**
 * Where a drag is, as Motion's `PanInfo`: page coordinates, the distance
 * since the last event and since the start, and the velocity in px/s.
 *
 * @category schemas
 * @since 0.1.0
 */
export const DragInfo = Schema.Struct({ point: Point, delta: Point, offset: Point, velocity: Point })

/**
 * @category models
 * @since 0.1.0
 */
export type DragInfo = typeof DragInfo.Type

/**
 * Where a pinch is, as Motion's `PinchInfo`.
 *
 * @category schemas
 * @since 0.1.0
 */
export const PinchReport = Schema.Struct({ point: Point, offset: Point, scale: Schema.Number, rotate: Schema.Number })

/**
 * What a motion mount reports. A definition reports only the kinds its
 * options ask for: `Exited` with `exit`, `Pressed` with `press`, the drag and
 * pinch reports with `drag` and `pinch`.
 *
 * Map a report to a message with `MotionReport.matchOrElse`, which names only
 * the kinds the view handles:
 * `MotionReport.matchOrElse(report, { Exited: () => Message.ExitedToast() }, () => Component.noop)`.
 *
 * @category schemas
 * @since 0.1.0
 */
export const MotionReport = Schema.TaggedUnion({
  Exited: {},
  Pressed: {},
  DragStarted: { info: DragInfo },
  DragEnded: { info: DragInfo },
  PinchEnded: { info: PinchReport }
})

/**
 * @category models
 * @since 0.1.0
 */
export type MotionReport = typeof MotionReport.Type
