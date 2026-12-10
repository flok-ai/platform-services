<script setup lang="ts">
// A small, very light label over its value, used for the metadata in the run step cards.
// With `inline`, the label sits flush left and the value flush right on one row.
// Render it inside a <dl>.
defineProps<{
  label: string
  inline?: boolean
}>()
</script>

<template>
  <div :class="inline ? 'flex items-baseline justify-between gap-6' : ''">
    <dt class="shrink-0 text-xs text-muted-foreground/60">
      {{ label }}
    </dt>
    <dd :class="inline ? 'min-w-0 text-right' : 'mt-0.5'">
      <slot />
    </dd>
  </div>
</template>
