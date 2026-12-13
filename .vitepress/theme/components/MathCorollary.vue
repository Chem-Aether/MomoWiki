<template>
  <div class="custom-block math-block corollary">
    <p class="custom-block-title">{{ title }}</p>
    <slot />
  </div>
</template>

<script setup>
defineProps({ title: { type: String, default: '推论' } })
</script>

<style scoped>
.corollary {
  --math-block-bg: #f7f3fc;
  --math-block-border: #baa0d7;
  --math-block-accent: #7950a3;
}
.dark .corollary {
  --math-block-bg: #2b2237;
  --math-block-border: #6d5187;
  --math-block-accent: #7950a3;
}
</style>
