<!--
  motion-v (Motion for Vue), written the way its docs show: `motion.li` with
  whileHover/whilePress and AnimatePresence for the exit.
-->
<script setup lang="ts">
import { AnimatePresence, motion } from "motion-v"
import { shallowRef } from "vue"
import { ids, rowsFrom, type Row, rowCount, timing } from "../spec.ts"

const rows = shallowRef<ReadonlyArray<Row>>(rowsFrom(0, rowCount.initial))

let nextId = rowCount.initial

const add = (count: number) => {
  rows.value = [...rows.value, ...rowsFrom(nextId, count)]
  nextId += count
}

const remove = (id: number) => {
  rows.value = rows.value.filter((row) => row.id !== id)
}
</script>

<template>
  <div class="controls">
    <button :data-testid="ids.add" @click="add(1)">Add</button>
    <button :data-testid="ids.addMany" @click="add(100)">Add 100</button>
    <button :data-testid="ids.removeAll" @click="rows = []">Remove all</button>
  </div>
  <ul :data-testid="ids.list">
    <AnimatePresence>
      <motion.li
        v-for="row in rows"
        :key="row.id"
        class="row"
        :data-testid="ids.row"
        :initial="{ opacity: 0, y: 8 }"
        :animate="{ opacity: 1, y: 0, transition: timing.enter }"
        :exit="{ opacity: 0, height: 0, transition: timing.exit }"
        :while-hover="{ x: 4, transition: { duration: 0.15 } }"
        :while-press="{ scale: 0.98, transition: { duration: 0.1 } }"
      >
        <div class="row-inner">
          {{ row.label }}
          <button data-testid="remove" @click="remove(row.id)">Remove</button>
        </div>
      </motion.li>
    </AnimatePresence>
  </ul>
</template>
