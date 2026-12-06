<script setup lang="ts">
defineProps<{ compact?: boolean }>()
</script>

<template>
  <div
    class="inline-flex items-center font-bold"
    :class="compact ? 'gap-1.5 text-xl/none tracking-tight' : 'gap-3 text-5xl/none tracking-[-3.5px] max-md:text-[39px] max-md:tracking-[-2.7px]'"
  >
    <svg
      class="shrink-0 text-primary"
      :class="compact ? 'size-5' : 'size-11 max-md:size-9'"
      viewBox="-2 0 30 30"
      shape-rendering="crispEdges"
      aria-hidden="true"
    >
      <path
        d="M15 1H20V3H22V7H19V19H17V23H13V25H5V23H2V21H0V17H2V19H7V17H12V15H15V7H14V3H15Z"
        fill="currentColor"
      />
      <path
        d="M18 7H20V19H18V23H14V25H6V23H13V21H16V17H18Z"
        fill="currentColor"
      />
      <path
        d="M20 4h6v3h-6zM7 25h2v2h2v1H7zM14 24h2v3h2v1h-4z"
        class="fill-brand-orange"
      />
      <path
        d="M17 3h1v1h-1z"
        class="fill-navy"
      />
    </svg>
    <span :class="compact ? 'group-data-[collapsible=icon]:hidden' : undefined">flok<span class="text-brand-orange">.</span></span>
  </div>
</template>
