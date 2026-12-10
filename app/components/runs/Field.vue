<script setup lang="ts">
// A small, very light label over its value, used for the metadata in the run step cards.
// Render it inside a <dl>.
defineProps<{ label: string }>()
</script>

<template>
  <div>
    <dt class="text-xs text-muted-foreground/60">
      {{ label }}
    </dt>
    <dd class="mt-0.5">
      <slot />
    </dd>
  </div>
</template>
