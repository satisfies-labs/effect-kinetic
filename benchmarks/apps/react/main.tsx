// motion/react, written the way its docs show: `motion.li` with
// whileHover/whileTap and AnimatePresence for the exit.
import { AnimatePresence, motion } from "motion/react"
import { StrictMode, useState } from "react"
import { createRoot } from "react-dom/client"
import { ids, rowsFrom, type Row, rowCount, timing } from "../spec.ts"

const App = () => {
  const [rows, setRows] = useState<ReadonlyArray<Row>>(() => rowsFrom(0, rowCount.initial))
  const [nextId, setNextId] = useState(rowCount.initial)

  const add = (count: number) => {
    setRows((current) => [...current, ...rowsFrom(nextId, count)])
    setNextId((id) => id + count)
  }

  return (
    <>
      <div className="controls">
        <button data-testid={ids.add} onClick={() => add(1)}>
          Add
        </button>
        <button data-testid={ids.addMany} onClick={() => add(100)}>
          Add 100
        </button>
        <button data-testid={ids.removeAll} onClick={() => setRows([])}>
          Remove all
        </button>
      </div>
      <ul data-testid={ids.list}>
        <AnimatePresence>
          {rows.map((row) => (
            <motion.li
              key={row.id}
              className="row"
              data-testid={ids.row}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0, transition: timing.enter }}
              exit={{ opacity: 0, height: 0, transition: timing.exit }}
              whileHover={{ x: 4, transition: { duration: 0.15 } }}
              whileTap={{ scale: 0.98, transition: { duration: 0.1 } }}
            >
              <div className="row-inner">
                {row.label}
                <button
                  data-testid="remove"
                  onClick={() => setRows((current) => current.filter((r) => r.id !== row.id))}
                >
                  Remove
                </button>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </>
  )
}

const container = document.getElementById("app")

if (container === null) throw new Error("missing #app")

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>
)
