<script setup lang="ts">
import { Square, SquareDot, SquareX } from '@lucide/vue'
import { WORKFLOW_STAGES, WORKFLOW_STAGE_STATUSES } from '#shared/enums/workflow-stage'
import { deriveStages } from '#shared/utils/derive-stages.utils'
import type { RunSummary } from '#shared/utils/zod-schemas/run-read.schema'

// One outlined square per display stage, in shades of gray only, so the status dot stays the first
// thing the eye finds: a solid square when a stage succeeded, with an X where it failed.
const props = defineProps<{
  steps: RunSummary['steps']
  prUrl: string | null
}>()

const labels = {
  [WORKFLOW_STAGES.PLANNER]: 'Planner',
  [WORKFLOW_STAGES.CODER]: 'Coder',
  [WORKFLOW_STAGES.REVIEWER]: 'Reviewer',
  [WORKFLOW_STAGES.PR_OPEN]: 'PR open',
} as const satisfies Record<(typeof WORKFLOW_STAGES)[keyof typeof WORKFLOW_STAGES], string>
const icons = {
  [WORKFLOW_STAGE_STATUSES.PENDING]: Square,
  [WORKFLOW_STAGE_STATUSES.RUNNING]: SquareDot,
  [WORKFLOW_STAGE_STATUSES.SUCCEEDED]: Square,
  [WORKFLOW_STAGE_STATUSES.FAILED]: SquareX,
} as const
const colors = {
  [WORKFLOW_STAGE_STATUSES.PENDING]: 'text-slate-200',
  [WORKFLOW_STAGE_STATUSES.RUNNING]: 'text-slate-300',
  [WORKFLOW_STAGE_STATUSES.SUCCEEDED]: 'fill-slate-200 text-slate-300',
  [WORKFLOW_STAGE_STATUSES.FAILED]: 'text-slate-400',
} as const
const stages = computed(() => deriveStages(props.steps, props.prUrl))
</script>

<template>
  <ul
    class="flex items-center gap-1"
    aria-label="Workflow stages"
  >
    <li
      v-for="item in stages"
      :key="item.stage"
      :title="`${labels[item.stage]}: ${item.status}`"
    >
      <component
        :is="icons[item.status]"
        class="size-4"
        :class="colors[item.status]"
        aria-hidden="true"
      />
      <span class="sr-only">{{ labels[item.stage] }}: {{ item.status }}</span>
    </li>
  </ul>
</template>
