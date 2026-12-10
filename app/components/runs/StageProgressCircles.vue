<script setup lang="ts">
import { CircleCheck, CircleDot, CircleX, Circle } from '@lucide/vue'
import { WORKFLOW_STAGES, WORKFLOW_STAGE_STATUSES } from '#shared/enums/workflow-stage'
import { deriveStages } from '#shared/utils/derive-stages.utils'
import type { RunSummary } from '#shared/utils/zod-schemas/run-read.schema'

// One circle per display stage, filled in as stages finish, so a failure shows where it happened.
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
  [WORKFLOW_STAGE_STATUSES.PENDING]: Circle,
  [WORKFLOW_STAGE_STATUSES.RUNNING]: CircleDot,
  [WORKFLOW_STAGE_STATUSES.SUCCEEDED]: CircleCheck,
  [WORKFLOW_STAGE_STATUSES.FAILED]: CircleX,
} as const
const colors = {
  [WORKFLOW_STAGE_STATUSES.PENDING]: 'text-muted-foreground/40',
  [WORKFLOW_STAGE_STATUSES.RUNNING]: 'animate-pulse text-green-500',
  [WORKFLOW_STAGE_STATUSES.SUCCEEDED]: 'text-green-500',
  [WORKFLOW_STAGE_STATUSES.FAILED]: 'text-red-500',
} as const
const stages = computed(() => deriveStages(props.steps, props.prUrl))
</script>

<template>
  <ul
    class="flex items-center gap-1.5"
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
