<script setup lang="ts">
import { ArrowDown, ArrowUp, ChevronsUpDown } from '@lucide/vue'

defineProps<{
  label: string
  sorted: false | 'asc' | 'desc'
  alignRight?: boolean
}>()

defineEmits<{
  toggle: []
}>()
</script>

<template>
  <button
    type="button"
    class="group inline-flex items-center gap-1 rounded-sm font-medium hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
    :class="alignRight ? 'flex-row-reverse' : ''"
    @click="$emit('toggle')"
  >
    {{ label }}
    <ArrowUp
      v-if="sorted === 'asc'"
      class="size-3.5"
      aria-hidden="true"
    />
    <ArrowDown
      v-else-if="sorted === 'desc'"
      class="size-3.5"
      aria-hidden="true"
    />
    <ChevronsUpDown
      v-else
      class="size-3.5 text-muted-foreground/50 group-hover:text-muted-foreground"
      aria-hidden="true"
    />
  </button>
</template>
