// Hand-written DOM with motion's vanilla API: the baseline. Every row wires
// its own gestures and keeps its cancel functions, as an app without a
// framework would.
import { animate, hover, press } from "motion"
import { ids, rowsFrom, type Row, rowCount, timing } from "../spec.ts"

const app = document.getElementById("app")

if (app === null) throw new Error("missing #app")

const list = document.createElement("ul")

const cleanups = new Map<HTMLElement, () => void>()

let nextId = 0

list.dataset["testid"] = ids.list

const button = (label: string, testId: string, onClick: () => void): HTMLButtonElement => {
  const element = document.createElement("button")

  element.textContent = label
  element.dataset["testid"] = testId
  element.addEventListener("click", onClick)

  return element
}

const mountRow = (row: Row): void => {
  const item = document.createElement("li")
  const inner = document.createElement("div")
  const remove = button("Remove", "remove", () => removeRow(item))

  item.className = "row"
  item.dataset["testid"] = ids.row
  inner.className = "row-inner"
  inner.append(row.label, remove)
  item.append(inner)
  list.append(item)
  animate(item, { opacity: [0, 1], y: [8, 0] }, timing.enter)

  const stopHover = hover(item, () => {
    animate(item, { x: 4 }, { duration: 0.15 })

    return () => animate(item, { x: 0 }, { duration: 0.15 })
  })

  const stopPress = press(item, () => {
    animate(item, { scale: 0.98 }, { duration: 0.1 })

    return () => animate(item, { scale: 1 }, { duration: 0.1 })
  })

  cleanups.set(item, () => {
    stopHover()
    stopPress()
  })
}

const removeRow = (item: HTMLElement): void => {
  cleanups.get(item)?.()
  cleanups.delete(item)
  void animate(item, { opacity: 0, height: 0 }, timing.exit).finished.then(() => item.remove())
}

const addRows = (count: number): void => {
  for (const row of rowsFrom(nextId, count)) mountRow(row)
  nextId += count
}

app.append(Object.assign(document.createElement("div"), { className: "controls" }), list)

app.firstElementChild?.append(
  button("Add", ids.add, () => addRows(1)),
  button("Add 100", ids.addMany, () => addRows(100)),
  button("Remove all", ids.removeAll, () => {
    for (const item of Array.from(list.querySelectorAll<HTMLElement>(`[data-testid="${ids.row}"]`))) removeRow(item)
  })
)

addRows(rowCount.initial)
