<script setup lang="ts">
import { FileJson } from '@lucide/vue'
import { RUN_STATUSES } from '#shared/enums/run-status'
import { STEP_FAILURE_CAUSES } from '#shared/enums/step-failure-cause'
import type { StepFailureCause } from '#shared/utils/zod-schemas/step-report.schema'
import type { RunDetail } from '#shared/utils/zod-schemas/run-read.schema'
import { formatCostUsd, formatDuration } from '~/utils/runs'
import { formatDateTime } from '~/utils/format-date-time.utils'

// Everything known about one step: overview, execution and usage, plus the transcript link.
// Shown inside the step cards and in the flow chart's drawer.
defineProps<{
  runId: string
  projectSlug: string
  repositorySlug: string
  step: RunDetail['steps'][number]
  turnCap?: number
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

// Soft badges: the outcome is tinted all the way through, background and text.
const outcomeTints = {
  [RUN_STATUSES.SUCCEEDED]: 'border-transparent bg-green-100 text-green-800',
  [RUN_STATUSES.FAILED]: 'border-transparent bg-red-100 text-red-800',
  none: 'border-transparent bg-slate-100 text-slate-600',
}
const outcomeLabels = {
  [RUN_STATUSES.SUCCEEDED]: 'Completed',
  [RUN_STATUSES.FAILED]: 'Failed',
  none: 'Not reported',
}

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
  <div class="text-sm">
    <div class="flex flex-col gap-6 [&_section]:border-t [&_section]:pt-6 [&>section:first-child]:border-t-0 [&>section:first-child]:pt-0">
      <section>
        <h3 class="mb-4 text-xs font-medium tracking-wider text-primary uppercase">
          Overview
        </h3>
        <dl class="flex flex-col gap-2">
          <RunsField
            inline
            label="Step ID"
          >
            <span class="font-mono wrap-anywhere">{{ step.id }}</span>
          </RunsField>
          <RunsField
            inline
            label="Outcome"
          >
            <span class="flex flex-wrap items-center gap-x-2 gap-y-1">
              <UiBadge
                class="px-2.5 text-xs font-medium"
                :class="outcomeTints[step.status ?? 'none']"
              >
                {{ outcomeLabels[step.status ?? 'none'] }}
              </UiBadge>
              <span
                v-if="step.cause"
                class="text-muted-foreground"
              >
                {{ causeLabels[step.cause] }}<template v-if="step.exitCode !== null">
                  · exit {{ step.exitCode }}
                </template>
              </span>
            </span>
          </RunsField>
        </dl>
      </section>
      <section>
        <h3 class="mb-4 text-xs font-medium tracking-wider text-primary uppercase">
          Execution
        </h3>
        <dl class="flex flex-col gap-2">
          <RunsField
            inline
            label="Started"
          >
            <time
              v-if="step.startedAt"
              :datetime="step.startedAt"
              :title="step.startedAt"
            >{{ formatDateTime(step.startedAt) }}</time>
            <template v-else>
              -
            </template>
          </RunsField>
          <RunsField
            inline
            label="Duration"
          >
            <span class="tabular-nums">{{ step.durationSeconds === null ? '-' : formatDuration(step.durationSeconds) }}</span>
          </RunsField>
          <RunsField
            v-if="turnCap !== undefined"
            inline
            label="Turn cap"
          >
            <span class="tabular-nums">{{ turnCap }}</span>
          </RunsField>
          <RunsField
            inline
            label="Agent image"
          >
            <span class="font-mono wrap-anywhere">{{ step.agentImage ?? '-' }}</span>
            <span
              v-if="step.agentImageId"
              class="mt-1 block font-mono text-xs text-muted-foreground"
              :title="step.agentImageId"
            >{{ shortDigest(step.agentImageId) ?? '-' }}</span>
          </RunsField>
        </dl>
      </section>
      <div class="contents">
        <section>
          <h3 class="mb-4 text-xs font-medium tracking-wider text-primary uppercase">
            Cost
          </h3>
          <dl class="flex flex-col gap-2 tabular-nums">
            <RunsField
              inline
              label="Total cost"
            >
              <span class="font-medium">{{ step.costUsd === null ? '-' : formatCostUsd(step.costUsd) }}</span>
            </RunsField>
            <RunsField
              inline
              label="Model"
            >
              <span class="wrap-anywhere">{{ step.model ?? '-' }}</span>
            </RunsField>
          </dl>
        </section>
        <section>
          <h3 class="mb-4 text-xs font-medium tracking-wider text-primary uppercase">
            Tokens
          </h3>
          <dl class="flex flex-col gap-2 tabular-nums">
            <RunsField
              inline
              label="Input"
            >
              {{ tokens(step.inputTokens) }}
            </RunsField>
            <RunsField
              inline
              label="Output"
            >
              {{ tokens(step.outputTokens) }}
            </RunsField>
            <RunsField
              inline
              label="Cache read"
            >
              {{ tokens(step.cacheReadInputTokens) }}
            </RunsField>
            <RunsField
              inline
              label="Cache write"
            >
              {{ tokens(step.cacheWriteInputTokens) }}
            </RunsField>
          </dl>
        </section>
      </div>
    </div>
    <UiButton
      as-child
      variant="secondary"
      size="sm"
      class="mt-6 font-normal"
    >
      <NuxtLink
        :to="`/${projectSlug}/${repositorySlug}/runs/${runId}/steps/${step.id}/transcript`"
        :aria-label="`View transcript for ${step.role}`"
      >
        <FileJson
          class="size-3.5"
          aria-hidden="true"
        />
        View transcript
      </NuxtLink>
    </UiButton>
  </div>
</template>
