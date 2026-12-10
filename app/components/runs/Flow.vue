<script setup lang="ts">
import { Handle, Position, VueFlow } from '@vue-flow/core'
import '@vue-flow/core/dist/style.css'
import type { RunDetail } from '#shared/utils/zod-schemas/run-read.schema'
import { FLOW_NODE_HEIGHT, FLOW_NODE_WIDTH, layoutFlow } from '~/utils/runs/flow-layout.utils'
import { formatDuration } from '~/utils/runs'

// The run's steps as a top-to-bottom flow chart. Clicking a step emits its ID so the page can
// show the details in a drawer.
const props = defineProps<{ steps: RunDetail['steps'] }>()
const emit = defineEmits<{ select: [stepId: string] }>()

const layout = computed(() => layoutFlow(props.steps.map(step => step.id)))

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
    class="rounded-lg border bg-muted/30"
    :style="{ height: `${layout.height + 64}px` }"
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
        :min-zoom="0.5"
        :max-zoom="1.5"
        :fit-view-on-init="true"
        :fit-view-options="{ padding: 0.2, maxZoom: 1 }"
      >
        <template #node-step="{ data }">
          <button
            type="button"
            class="flex items-center gap-3 rounded-md border bg-card px-4 text-left shadow-xs hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring"
            :style="{ width: `${FLOW_NODE_WIDTH}px`, height: `${FLOW_NODE_HEIGHT}px` }"
            @click="emit('select', data.id)"
          >
            <RunsStatusDot
              :status="data.status"
              hide-label
            />
            <span class="flex-1 text-base font-medium capitalize">{{ data.role }}</span>
            <span class="text-sm text-muted-foreground/70 tabular-nums">
              {{ data.durationSeconds === null ? '-' : formatDuration(data.durationSeconds) }}
            </span>
          </button>
          <Handle
            type="target"
            :position="Position.Top"
          />
          <Handle
            type="source"
            :position="Position.Bottom"
          />
        </template>
      </VueFlow>
    </ClientOnly>
  </div>
</template>
