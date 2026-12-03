// The one app every implementation builds, so the numbers compare the
// animation layer and not the app.
//
// A list of rows. Each row enters (opacity + y), lifts on hover, scales on
// press and exits (opacity + height) before it leaves the DOM. The harness
// drives every app through the same buttons and test ids.

export const rowCount = { initial: 200 }

export const timing = {
  enter: { duration: 0.2 },
  exit: { duration: 0.2 }
} as const

export const ids = {
  list: "list",
  add: "add",
  addMany: "add-many",
  removeAll: "remove-all",
  row: "row"
} as const

export interface Row {
  readonly id: number
  readonly label: string
}

export const rowsFrom = (from: number, count: number): ReadonlyArray<Row> =>
  Array.from({ length: count }, (_, index) => ({ id: from + index, label: `Row ${from + index}` }))
