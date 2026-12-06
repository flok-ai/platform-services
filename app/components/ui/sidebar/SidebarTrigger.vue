<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { PanelLeft } from '@lucide/vue'
import { cn } from '~/utils/cn.utils'
import { Button } from '~/components/ui/button'
import { useSidebar } from './sidebar.utils'

const props = defineProps<{
  class?: HTMLAttributes['class']
}>()

const {
  isMobile, open, openMobile, toggleSidebar,
} = useSidebar()
</script>

<template>
  <Button
    data-sidebar="trigger"
    data-slot="sidebar-trigger"
    type="button"
    :aria-expanded="isMobile ? openMobile : open"
    variant="ghost"
    size="icon"
    :class="cn('h-7 w-7', props.class)"
    @click="toggleSidebar"
  >
    <PanelLeft />
    <span class="sr-only">Toggle sidebar</span>
  </Button>
</template>
