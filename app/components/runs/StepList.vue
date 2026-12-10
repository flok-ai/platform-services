<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { STEP_ROLES } from '#shared/enums/step-role'
import { STEP_FAILURE_CAUSES } from '#shared/enums/step-failure-cause'
import { RUN_STATUSES } from '#shared/enums/run-status'
import type { StepFailureCause } from '#shared/utils/zod-schemas/step-report.schema'
import type { StepRole } from '#shared/utils/zod-schemas/run.schema'
import type { RunDetail } from '#shared/utils/zod-schemas/run-read.schema'
import { formatCostUsd, formatDuration } from '~/utils/runs'

// One collapsible card per step. The collapsed row carries what you scan for (role, model, outcome,
// duration, cost); the rest is behind the chevron. Failed steps start open.
const props = defineProps<{
  runId: string
  projectSlug: string
  repositorySlug: string
  steps: RunDetail['steps']
}>()

const tokenFormat = new Intl.NumberFormat('en-US')
const causeLabels = {
  [STEP_FAILURE_CAUSES.PRECONDITION_FAILED]: 'Precondition failed',
  [STEP_FAILURE_CAUSES.TIMED_OUT]: 'Timed out',
  [STEP_FAILURE_CAUSES.CREDITS_EXHAUSTED]: 'Credits exhausted',
  [STEP_FAILURE_CAUSES.AUTH_FAILED]: 'Authentication failed',
  [STEP_FAILURE_CAUSES.TURN_LIMIT_REACHED]: 'Turn limit reached',
  [STEP_FAILURE_CAUSES.CONTEXT_EXCEEDED]: 'Context limit exceeded',
  [STEP_FAILURE_CAUSES.UNCLASSIFIED]: 'Unclassified',
} satisfies Record<StepFailureCause, string>
const roleTints = {
  [STEP_ROLES.PLANNER]: 'bg-[#bd9af5]',
  [STEP_ROLES.CODER]: 'bg-[#57d9c6]',
  [STEP_ROLES.REVIEWER]: 'bg-[#ef9dcd]',
} satisfies Record<StepRole, string>

const openByDefault = computed(() => props.steps
  .filter(step => step.status === RUN_STATUSES.FAILED)
  .map(step => step.id))

const digestPreviewLength = 'sha256:'.length + 12

function shortDigest(agentImageId: string): string | undefined {
  const digest = agentImageId.match(/sha256:[a-f0-9]{64}$/i)?.[0]
  return digest ? digest.slice(0, digestPreviewLength) + '…' : undefined
}

function tokens(count: number | null) {
  return count === null ? '-' : tokenFormat.format(count)
}
</script>

<template>
  <UiAccordion
    type="multiple"
    :default-value="openByDefault"
    class="flex flex-col gap-3"
    aria-label="Run steps"
  >
    <UiAccordionItem
      v-for="step in steps"
      :key="step.id"
      :value="step.id"
      class="rounded-lg border bg-card last:border-b"
    >
      <UiAccordionTrigger
        class="flex-row-reverse items-center justify-end gap-3 px-4 py-3 hover:no-underline [&[data-state=open]>svg]:rotate-90"
      >
        <span class="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
          <span class="inline-flex items-center gap-2 font-medium capitalize">
            <span
              class="size-2 rounded-full"
              :class="roleTints[step.role]"
              aria-hidden="true"
            />
            {{ step.role }}
          </span>
          <span class="min-w-0 font-normal text-muted-foreground wrap-anywhere">
            {{ step.model ?? '-' }}
          </span>
          <span class="ml-auto flex items-center gap-4 font-normal text-muted-foreground tabular-nums">
            <RunsStatusDot
              :status="step.status"
              hide-label
            />
            <span class="w-16 text-right">
              {{ step.durationSeconds === null ? '-' : formatDuration(step.durationSeconds) }}
            </span>
            <span class="w-20 text-right">
              {{ step.costUsd === null ? '-' : formatCostUsd(step.costUsd) }}
            </span>
          </span>
        </span>
        <template #icon>
          <ChevronRight class="pointer-events-none size-4 shrink-0 text-muted-foreground transition-transform duration-200" />
        </template>
      </UiAccordionTrigger>
      <UiAccordionContent class="px-4 pt-1 pb-4 pl-11">
        <dl class="grid grid-cols-[7rem_1fr] gap-x-4 gap-y-2">
          <template v-if="step.cause || step.status === RUN_STATUSES.FAILED">
            <dt class="text-muted-foreground">
              Outcome
            </dt>
            <dd>
              {{ step.status }}<template v-if="step.cause">
                · {{ causeLabels[step.cause] }}
              </template><template v-if="step.exitCode !== null">
                · exit {{ step.exitCode }}
              </template>
            </dd>
          </template>
          <dt class="text-muted-foreground">
            Agent image
          </dt>
          <dd class="font-mono wrap-anywhere">
            {{ step.agentImage ?? '-' }}
            <span
              v-if="step.agentImageId"
              class="block text-xs text-muted-foreground"
              :title="step.agentImageId"
            >{{ shortDigest(step.agentImageId) ?? '-' }}</span>
          </dd>
          <dt class="text-muted-foreground">
            Tokens
          </dt>
          <dd class="tabular-nums">
            <dl class="grid w-fit grid-cols-[auto_auto] gap-x-4 gap-y-0.5">
              <dt class="text-muted-foreground">
                Input
              </dt>
              <dd class="text-right">
                {{ tokens(step.inputTokens) }}
              </dd>
              <dt class="text-muted-foreground">
                Output
              </dt>
              <dd class="text-right">
                {{ tokens(step.outputTokens) }}
              </dd>
              <dt class="text-muted-foreground">
                Cache read
              </dt>
              <dd class="text-right">
                {{ tokens(step.cacheReadInputTokens) }}
              </dd>
              <dt class="text-muted-foreground">
                Cache write
              </dt>
              <dd class="text-right">
                {{ tokens(step.cacheWriteInputTokens) }}
              </dd>
            </dl>
          </dd>
        </dl>
        <NuxtLink
          :to="`/${projectSlug}/${repositorySlug}/runs/${runId}/steps/${step.id}/transcript`"
          :aria-label="`View transcript for ${step.role}`"
          class="mt-4 inline-block text-primary underline underline-offset-2"
        >
          View transcript
        </NuxtLink>
      </UiAccordionContent>
    </UiAccordionItem>
  </UiAccordion>
</template>
