<template>
  <div class="custom-block math-block definition">
    <p class="custom-block-title">{{ title }}</p>
    <slot />
  </div>
</template>

<script setup>
defineProps({ title: { type: String, default: '定义' } })
</script>

<style scoped>
.definition {
  --math-block-bg: #f1fbf5;
  --math-block-border: #8ac5a5;
  --math-block-accent: #168653;
}
.dark .definition {
  --math-block-bg: #192c24;
  --math-block-border: #386b50;
  --math-block-accent: #237c50;
}
</style>
