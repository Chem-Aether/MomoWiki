<template>
  <div class="custom-block math-block theorem">
    <p class="custom-block-title">{{ title }}</p>
    <slot />
  </div>
</template>

<script setup>
defineProps({ title: { type: String, default: '定理' } })
</script>

<style scoped>
.theorem {
  --math-block-bg: #fff9ef;
  --math-block-border: #e4bd78;
  --math-block-accent: #a65c08;
}
.dark .theorem {
  --math-block-bg: #30271c;
  --math-block-border: #806038;
  --math-block-accent: #92530e;
}
</style>
