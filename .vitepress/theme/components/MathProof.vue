<template>
  <div class="custom-block math-block proof">
    <p class="custom-block-title">{{ title }}</p>
    <slot />
    <span class="proof-end" aria-label="证毕">□</span>
  </div>
</template>

<script setup>
defineProps({ title: { type: String, default: '证明' } })
</script>

<style scoped>
.proof {
  --math-block-bg: #f7f8fa;
  --math-block-border: #bac1cc;
  --math-block-accent: #526174;
}
.dark .proof {
  --math-block-bg: #252930;
  --math-block-border: #505b6a;
  --math-block-accent: #526174;
}
.proof-end { display: block; margin-top: 8px; text-align: right; }
</style>
