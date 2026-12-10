<script setup lang="ts">
import { Check, ChevronsUpDown } from '@lucide/vue'

export type SwitcherItem = {
  key: string
  label: string
  to: string
}

defineProps<{
  label: string
  description: string
  items: SwitcherItem[]
  activeKey?: string
}>()
</script>

<template>
  <UiDropdownMenu>
    <UiDropdownMenuTrigger as-child>
      <UiButton
        variant="ghost"
        class="h-7 gap-0.5 font-normal has-[>svg]:pr-0 has-[>svg]:pl-1"
        :aria-label="`${description}, current: ${label}`"
      >
        {{ label }}
        <ChevronsUpDown
          class="size-3.5 text-muted-foreground"
          aria-hidden="true"
        />
      </UiButton>
    </UiDropdownMenuTrigger>
    <UiDropdownMenuContent align="start">
      <UiDropdownMenuItem
        v-for="item in items"
        :key="item.key"
        as-child
      >
        <NuxtLink :to="item.to">
          <Check
            :class="item.key === activeKey ? '' : 'invisible'"
            aria-hidden="true"
          />
          {{ item.label }}
        </NuxtLink>
      </UiDropdownMenuItem>
    </UiDropdownMenuContent>
  </UiDropdownMenu>
</template>
