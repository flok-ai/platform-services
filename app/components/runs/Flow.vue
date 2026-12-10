<script setup lang="ts">
import { Handle, Position, VueFlow, useVueFlow } from '@vue-flow/core'
import { useResizeObserver } from '@vueuse/core'
import '@vue-flow/core/dist/style.css'
import type { RunDetail } from '#shared/utils/zod-schemas/run-read.schema'
import { FLOW_NODE_HEIGHT, FLOW_NODE_WIDTH, layoutFlow } from '~/utils/runs/flow-layout.utils'
import { formatDuration } from '~/utils/runs'

// The run's steps as a top-to-bottom flow chart. Clicking a step emits its ID so the page can
// show the details in a drawer.
const props = defineProps<{ steps: RunDetail['steps'] }>()
const emit = defineEmits<{ select: [stepId: string] }>()

// The chart is shown at its natural size (zoom 1) and centered in the well. It is re-centered, never
// rescaled, when the well changes width, for example when the side panel opens.
const { setViewport } = useVueFlow()
const container = ref<HTMLElement>()
const wellSize = ref({
  width: 0,
  height: 0,
})
useResizeObserver(container, ([entry]) => {
  wellSize.value = {
    width: entry!.contentRect.width,
    height: entry!.contentRect.height,
  }
})

const layout = computed(() => layoutFlow(props.steps.map(step => step.id)))

const chartWidth = computed(() => Math.max(FLOW_NODE_WIDTH, ...[...layout.value.positions.values()].map(({ x }) => x + FLOW_NODE_WIDTH)))

function center() {
  void setViewport({
    x: (wellSize.value.width - chartWidth.value) / 2,
    y: (wellSize.value.height - layout.value.height) / 2,
    zoom: 1,
  })
}
watch(wellSize, center)

const nodes = computed(() => props.steps.map(step => ({
  id: step.id,
  type: 'step',
  position: layout.value.positions.get(step.id)!,
  data: step,
})))

const edges = computed(() => layout.value.edges.map(({ source, target }) => ({
  id: `${source}-${target}`,
  source,
  target,
  type: 'smoothstep',
})))
</script>

<template>
  <div
    ref="container"
    class="rounded-lg border bg-slate-200/50 dark:bg-slate-900"
    :style="{ height: `${layout.height + 160}px` }"
    role="group"
    aria-label="Run steps flow"
  >
    <ClientOnly>
      <VueFlow
        :nodes="nodes"
        :edges="edges"
        :nodes-draggable="false"
        :nodes-connectable="false"
        :zoom-on-scroll="false"
        :zoom-on-double-click="false"
        :zoom-on-pinch="false"
        :pan-on-drag="false"
        :min-zoom="1"
        :max-zoom="1"
        @init="center"
      >
        <template #node-step="{ data }">
          <button
            type="button"
            class="flex items-center gap-2 rounded-md border bg-card px-3 text-left shadow-xs hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring"
            :style="{ width: `${FLOW_NODE_WIDTH}px`, height: `${FLOW_NODE_HEIGHT}px` }"
            @click="emit('select', data.id)"
          >
            <RunsStatusDot
              :status="data.status"
              hide-label
            />
            <span class="flex-1 text-xs font-medium capitalize">{{ data.role }}</span>
            <span class="text-xs text-muted-foreground/70 tabular-nums">
              {{ data.durationSeconds === null ? '-' : formatDuration(data.durationSeconds) }}
            </span>
          </button>
          <Handle
            class="size-2! rounded-full! border! border-slate-300! bg-white!"
            type="target"
            :position="Position.Top"
          />
          <Handle
            class="size-2! rounded-full! border! border-slate-300! bg-white!"
            type="source"
            :position="Position.Bottom"
          />
        </template>
      </VueFlow>
    </ClientOnly>
  </div>
</template>
