<!--
  Svelte 5 with motion's vanilla API through attachments, as motion.dev/docs/svelte
  shows: Motion has no Svelte component. Svelte has no exit hook that waits for
  Motion, so a removed row stays in state with `present: false` until its exit
  animation finishes, as the effect-kinetic app does.
-->
<script lang="ts">
  import { animate, hover, press } from "motion"
  import type { Attachment } from "svelte/attachments"
  import { ids, rowsFrom, rowCount, timing } from "../spec.ts"

  interface Row {
    readonly id: number
    readonly label: string
    readonly present: boolean
  }

  const present = (from: number, count: number): Array<Row> =>
    rowsFrom(from, count).map((row) => ({ ...row, present: true }))

  let rows = $state.raw(present(0, rowCount.initial))

  let nextId = rowCount.initial

  const add = (count: number) => {
    rows = [...rows, ...present(nextId, count)]
    nextId += count
  }

  const remove = (id: number) => {
    rows = rows.map((row) => (row.id === id ? { ...row, present: false } : row))
  }

  const removeAll = () => {
    rows = rows.map((row) => ({ ...row, present: false }))
  }

  const rowMotion: Attachment<HTMLElement> = (element) => {
    animate(element, { opacity: [0, 1], y: [8, 0] }, timing.enter)

    const stopHover = hover(element, () => {
      animate(element, { x: 4 }, { duration: 0.15 })

      return () => animate(element, { x: 0 }, { duration: 0.15 })
    })

    const stopPress = press(element, () => {
      animate(element, { scale: 0.98 }, { duration: 0.1 })

      return () => animate(element, { scale: 1 }, { duration: 0.1 })
    })

    return () => {
      stopHover()
      stopPress()
    }
  }

  const exit =
    (id: number): Attachment<HTMLElement> =>
    (element) => {
      void animate(element, { opacity: 0, height: 0 }, timing.exit).finished.then(() => {
        rows = rows.filter((row) => row.id !== id || row.present)
      })
    }
</script>

<div class="controls">
  <button data-testid={ids.add} onclick={() => add(1)}>Add</button>
  <button data-testid={ids.addMany} onclick={() => add(100)}>Add 100</button>
  <button data-testid={ids.removeAll} onclick={removeAll}>Remove all</button>
</div>
<ul data-testid={ids.list}>
  {#each rows as row (row.id)}
    <li class="row" data-testid={ids.row} {@attach rowMotion} {@attach !row.present && exit(row.id)}>
      <div class="row-inner">
        {row.label}
        <button data-testid="remove" onclick={() => remove(row.id)}>Remove</button>
      </div>
    </li>
  {/each}
</ul>
