<template>
  <div class="three-line-table-wrap">
    <table class="three-line-table">
      <thead>
        <tr>
          <th v-for="(column, index) in columns" :key="`head-${index}`">{{ column }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, rowIndex) in rows" :key="`row-${rowIndex}`">
          <td v-for="(cell, cellIndex) in row" :key="`cell-${rowIndex}-${cellIndex}`">{{ cell }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup>
defineProps({
  columns: { type: Array, required: true },
  rows: { type: Array, required: true }
})
</script>

<style scoped>
.three-line-table-wrap {
  width: 100%;
  margin: 1rem 0;
}

.three-line-table {
  display: table !important;
  width: 100%;
  max-width: 100%;
  border-collapse: collapse;
  border-top: 2px solid var(--vp-c-text-1);
  border-bottom: 2px solid var(--vp-c-text-1);
  table-layout: fixed;
  font-size: 0.92em;
  overflow: visible !important;
}

.three-line-table th,
.three-line-table td {
  padding: 0.35rem 0.65rem;
  text-align: center;
  overflow-wrap: anywhere;
  border: 0 !important;
  background: transparent !important;
}

.three-line-table thead tr {
  border-bottom: 1px solid var(--vp-c-text-1);
}

.three-line-table thead,
.three-line-table tbody {
  width: 100%;
}

.three-line-table th:first-child,
.three-line-table td:first-child {
  text-align: left;
  width: 28%;
}
</style>
