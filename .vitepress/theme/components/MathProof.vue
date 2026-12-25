<template>
  <div class="custom-block math-block proof">
    <strong class="proof-title">{{ title }}</strong>
    <slot />
    <span class="proof-end" aria-label="证毕">□</span>
  </div>
</template>

<script setup>
defineProps({ title: { type: String, default: '证明' } })
</script>

<style scoped>
.proof {
  --math-block-bg: transparent;
  --math-block-border: #bac1cc;
  line-height: 1.85;
}
.dark .proof {
  --math-block-border: #505b6a;
}
.proof-title { font-weight: 700; margin-inline-end: 0.5em; }
.proof-title + :deep(p) { display: inline; margin: 0; }
.proof-end { display: block; margin-top: 8px; text-align: right; }
</style>
