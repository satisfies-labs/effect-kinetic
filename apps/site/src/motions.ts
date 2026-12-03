// Every definition the demo runs. The page shows this file's source beside
// each stage, so what you read is what moves.
import { Schema } from "effect"
import { defineMotion } from "@satisfies-labs/effect-kinetic"

const out = [0.23, 1, 0.32, 1] as const

const inOut = [0.77, 0, 0.175, 1] as const

// region toast
export const AnimateToast = defineMotion("AnimateToast", {
  initial: { opacity: 0, y: 24, scale: 0.98 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.24, ease: out }
  },
  press: { scale: 0.97, transition: { duration: 0.1 } },
  exit: {
    opacity: 0,
    y: 24,
    transition: { duration: 0.16, ease: out }
  }
})
// endregion toast

// region dialog
export const AnimatePopup = defineMotion("AnimatePopup", {
  initial: { opacity: 0, scale: 0.96 },
  animate: {
    opacity: 1,
    scale: 1,
    transition: { duration: 0.24, ease: out }
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    transition: { duration: 0.18, ease: out }
  }
})
// endregion dialog

// region row
export const AnimateRow = defineMotion("AnimateRow", {
  initial: { opacity: 0, x: -12 },
  animate: {
    opacity: 1,
    x: 0,
    height: "auto",
    transition: { duration: 0.22, ease: out }
  },
  hover: { x: 4, transition: { duration: 0.15 } },
  exit: {
    opacity: 0,
    height: 0,
    transition: { duration: 0.2, ease: inOut }
  }
})
// endregion row

// region press
export const AnimateButton = defineMotion("AnimateButton", {
  animate: {
    scale: 1,
    transition: { type: "spring", duration: 0.3, bounce: 0.3 }
  },
  hover: { scale: 1.04 },
  press: { scale: 0.94, transition: { duration: 0.08 } },
  pressOptions: { hold: 0.6 }
})
// endregion press

// region progress
export const AnimateMeter = defineMotion("AnimateMeter", {
  args: { value: Schema.Number },
  animate: ({ value }) => ({
    scaleX: value,
    transition: { type: "spring", duration: 0.5, bounce: 0 }
  })
})
// endregion progress

// region drag
export const AnimateCard = defineMotion("AnimateCard", {
  drag: { scale: 1.06, rotate: -2, transition: { duration: 0.15 } },
  dragOptions: {
    constraints: { left: -160, right: 160, top: -40, bottom: 40 },
    elastic: 0.2
  }
})
// endregion drag

// The reveal moves and fades, it doesn't clip: a fully clipped element has no
// visible area, so the viewport observer would never see 60% of it.
// region reveal
export const RevealLine = defineMotion("RevealLine", {
  initial: { opacity: 0, y: 32 },
  inView: { opacity: 1, y: 0, transition: { duration: 0.5, ease: inOut } },
  inViewOptions: { amount: 0.6 }
})
// endregion reveal

// region scroll
export const FollowScroll = defineMotion("FollowScroll", {
  scroll: {
    keyframes: { scaleX: [0, 1] },
    offset: ["start end", "end start"]
  }
})
// endregion scroll

// region focus
export const AnimateField = defineMotion("AnimateField", {
  animate: { scaleY: 0, transition: { duration: 0.15, ease: out } },
  focus: { scaleY: 1 }
})
// endregion focus
