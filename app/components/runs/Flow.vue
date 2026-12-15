<script setup lang="ts">
import { ConnectionMode, Handle, MarkerType, Position, VueFlow, useVueFlow } from '@vue-flow/core'
import githubIcon from '@iconify-icons/octicon/mark-github'
import branchIcon from '@iconify-icons/octicon/git-branch-24'
import pullRequestIcon from '@iconify-icons/octicon/git-pull-request-24'
import issueIcon from '@iconify-icons/octicon/issue-opened-24'
import { Icon } from '@iconify/vue/offline'
import { useResizeObserver } from '@vueuse/core'
import '@vue-flow/core/dist/style.css'
import type { RunDetail } from '#shared/utils/zod-schemas/run-read.schema'
import { FLOW_NODE_HEIGHT, FLOW_NODE_WIDTH, layoutFlow } from '~/utils/runs/flow-layout.utils'
import { RUN_STATUSES } from '#shared/enums/run-status'
import { formatDuration, stepCauseLabel } from '~/utils/runs'

// The run's steps as a top-to-bottom flow chart, with the systems the steps read and write in a
// column on the left. Clicking a step emits its ID so the page can show its details.
const props = defineProps<{
  steps: RunDetail['steps']
  // Shown as the GitHub group label, e.g. org-name/repo-name.
  repository: string
  issueNumber: number | null
  issueTitle?: string | null
  prTitle?: string | null
  prUrl: string | null
  branch: string | null
  // The step whose panel is open, highlighted in the chart.
  selectedStepId?: string | null
}>()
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

const layout = computed(() => layoutFlow(props.steps.map(step => ({
  id: step.id,
  role: step.role,
  hasError: step.status === RUN_STATUSES.FAILED || step.cause !== null,
}))))

function center() {
  void setViewport({
    x: (wellSize.value.width - layout.value.width) / 2,
    y: (wellSize.value.height - layout.value.height) / 2,
    zoom: 1,
  })
}
watch(wellSize, center)

const nodes = computed(() => [
  // A group node must come before the nodes inside it.
  ...(layout.value.group
    ? [
      {
        id: layout.value.group.id,
        type: 'group',
        position: layout.value.group.position,
        data: layout.value.group,
        style: {
          width: `${layout.value.group.width}px`,
          height: `${layout.value.group.height}px`,
        },
        selectable: false,
      },
    ]
    : []),
  ...layout.value.systems.map(system => ({
    id: system.id,
    type: 'system',
    parentNode: system.parent,
    extent: 'parent' as const,
    position: system.position,
    data: system,
    selectable: false,
  })),
  ...props.steps.map(step => ({
    id: step.id,
    type: 'step',
    position: layout.value.positions.get(step.id)!,
    data: step,
  })),
])

const systemIcons: Record<string, typeof githubIcon> = {
  'system:issues': issueIcon,
  'system:code': branchIcon,
  'system:pull-request': pullRequestIcon,
}

// What each GitHub object shows for this run.
const systemValues = computed<Record<string, string>>(() => ({
  'system:issues': props.issueNumber === null ? '-' : `#${props.issueNumber}`,
  'system:code': props.branch || 'Code',
  'system:pull-request': props.prUrl ? `#${props.prUrl.split('/').at(-1)}` : '-',
}))

const systemTitles = computed<Record<string, string | null | undefined>>(() => ({
  'system:issues': props.issueTitle,
  'system:pull-request': props.prTitle,
}))
const systemUrls = computed<Record<string, string | undefined>>(() => ({
  'system:issues': props.issueNumber === null ? undefined : `https://github.com/${props.repository}/issues/${props.issueNumber}`,
  'system:pull-request': props.prUrl ?? undefined,
}))

// Edge labels add noise, so only the edge under the pointer shows its label.
const hoveredEdgeId = ref<string | null>(null)

const arrow = {
  type: MarkerType.ArrowClosed,
  color: '#94a3b8',
}
const edges = computed(() => [
  ...layout.value.edges.map(({ source, target }) => ({
    id: `${source}-${target}`,
    source,
    target,
    sourceHandle: 'bottom',
    targetHandle: 'top',
    type: 'smoothstep',
  })),
  ...layout.value.systemEdges.map(edge => ({
    type: 'smoothstep',
    id: edge.id,
    source: edge.source,
    target: edge.target,
    // Each edge has its own connection point at both ends.
    sourceHandle: edge.source.startsWith('system:') ? edge.systemHandle : edge.stepHandle,
    targetHandle: edge.target.startsWith('system:') ? edge.systemHandle : edge.stepHandle,
    label: edge.id === hoveredEdgeId.value ? edge.label : undefined,
    labelStyle: {
      fontSize: '11px',
      fill: '#64748b',
    },
    labelBgStyle: { fill: '#e2e8f0' },
    style: {
      strokeDasharray: '4 4',
      stroke: '#94a3b8',
    },
    markerEnd: arrow,
    markerStart: edge.bidirectional ? arrow : undefined,
  })),
])

// Only steps with a connecting edge get a dot on that side: no dot above the first step or below the last.
const hasIncoming = computed(() => new Set(layout.value.edges.map(edge => edge.target)))
const hasOutgoing = computed(() => new Set(layout.value.edges.map(edge => edge.source)))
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
        :nodes-draggable="true"
        :nodes-connectable="false"
        :connection-mode="ConnectionMode.Loose"
        :zoom-on-scroll="false"
        :zoom-on-double-click="false"
        :zoom-on-pinch="false"
        :pan-on-drag="false"
        :min-zoom="1"
        :max-zoom="1"
        @init="center"
        @edge-mouse-enter="hoveredEdgeId = $event.edge.id"
        @edge-mouse-leave="hoveredEdgeId = null"
      >
        <template #node-step="{ data }">
          <button
            type="button"
            class="flex flex-col items-stretch rounded-md border bg-card px-4 py-3 text-left shadow-xs hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring"
            :class="data.id === selectedStepId ? 'border-slate-500 ring-1 ring-slate-500 dark:border-slate-300 dark:ring-slate-300' : ''"
            :aria-current="data.id === selectedStepId ? 'true' : undefined"
            :style="{ width: `${FLOW_NODE_WIDTH}px`, height: `${layout.heights.get(data.id)}px` }"
            @click="emit('select', data.id)"
          >
            <span class="flex items-start gap-2">
              <span class="flex h-4 items-center">
                <RunsStatusDot
                  :status="data.status"
                  hide-label
                />
              </span>
              <span class="min-w-0 flex-1">
                <span class="block text-xs font-medium capitalize">{{ data.role }}</span>
                <span class="block truncate text-xs text-muted-foreground/70">{{ data.model?.split('/').at(-1) ?? '-' }}</span>
              </span>
              <span class="text-xs leading-4 text-muted-foreground/70 tabular-nums">
                {{ data.durationSeconds === null ? '-' : formatDuration(data.durationSeconds) }}
              </span>
            </span>
            <span
              v-if="layout.heights.get(data.id)! > FLOW_NODE_HEIGHT"
              class="mt-2 block truncate rounded-sm border border-red-200 bg-red-50 px-2 py-1.5 text-xs text-red-800"
              role="alert"
            >
              <span class="font-medium">Error</span><template v-if="data.cause">: {{ stepCauseLabel(data.cause) }}</template>
            </span>
          </button>
          <Handle
            v-if="hasIncoming.has(data.id)"
            id="top"
            class="size-2! rounded-full! border! border-slate-300! bg-white!"
            type="target"
            :position="Position.Top"
          />
          <Handle
            v-if="hasOutgoing.has(data.id)"
            id="bottom"
            class="size-2! rounded-full! border! border-slate-300! bg-white!"
            type="source"
            :position="Position.Bottom"
          />
          <Handle
            v-for="handle in layout.stepHandles.get(data.id)"
            :id="handle.id"
            :key="handle.id"
            class="size-2! rounded-full! border! border-slate-300! bg-white!"
            type="target"
            :position="Position.Left"
            :style="{ top: `${handle.top * FLOW_NODE_HEIGHT}px` }"
          />
        </template>
        <template #node-group>
          <div
            class="flex size-full justify-center rounded-lg bg-white/40 pt-3 dark:bg-white/5"
          >
            <span class="flex h-5 items-center gap-1.5 text-xs text-muted-foreground/70">
              <Icon
                :icon="githubIcon"
                aria-hidden="true"
              />
              {{ repository }}
            </span>
          </div>
        </template>
        <template #node-system="{ data }">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <component
                :is="systemUrls[data.id] ? 'a' : 'span'"
                :href="systemUrls[data.id]"
                :aria-label="[data.label, systemValues[data.id], systemTitles[data.id]].filter(Boolean).join(' ')"
                :tabindex="systemUrls[data.id] ? undefined : 0"
                class="flex items-center gap-1 rounded-md border bg-card px-3 focus-visible:outline-2 focus-visible:outline-ring"
                :class="systemUrls[data.id] ? 'hover:bg-muted' : ''"
                :style="{ width: `${data.width}px`, height: `${data.height}px` }"
              >
                <Icon
                  :icon="systemIcons[data.id]!"
                  class="size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <span class="min-w-0 max-w-[20em] truncate text-xs">
                  <span :class="systemTitles[data.id] ? 'mr-1' : ''">{{ systemValues[data.id] }}</span>{{ systemTitles[data.id] }}
                </span>
              </component>
            </UiTooltipTrigger>
            <UiTooltipContent class="max-w-sm wrap-anywhere">
              {{ systemValues[data.id] }}<template v-if="systemTitles[data.id]">
                : {{ systemTitles[data.id] }}
              </template>
            </UiTooltipContent>
          </UiTooltip>
          <Handle
            v-for="handle in data.handles"
            :id="handle.id"
            :key="handle.id"
            class="size-2! rounded-full! border! border-slate-300! bg-white!"
            type="source"
            :position="Position.Right"
            :style="{ top: `${handle.top * 100}%` }"
          />
        </template>
      </VueFlow>
    </ClientOnly>
  </div>
</template>
