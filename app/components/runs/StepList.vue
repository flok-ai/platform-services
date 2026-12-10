<script setup lang="ts">
import { ChevronRight, FileJson } from '@lucide/vue'
import { STEP_FAILURE_CAUSES } from '#shared/enums/step-failure-cause'
import { RUN_STATUSES } from '#shared/enums/run-status'
import type { StepFailureCause } from '#shared/utils/zod-schemas/step-report.schema'
import type { RunDetail } from '#shared/utils/zod-schemas/run-read.schema'
import { formatCostUsd, formatDuration } from '~/utils/runs'
import { formatDateTime } from '~/utils/format-date-time.utils'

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
          <span class="w-24 text-base font-medium capitalize">
            {{ step.role }}
          </span>
          <span class="hidden min-w-0 font-normal text-muted-foreground/70 wrap-anywhere md:inline">
            {{ step.model ?? '-' }}
          </span>
          <span class="ml-auto flex items-center gap-3 font-normal tabular-nums">
            <span class="w-16 text-right text-muted-foreground/70">
              {{ step.durationSeconds === null ? '-' : formatDuration(step.durationSeconds) }}
            </span>
            <RunsStatusDot
              :status="step.status"
              hide-label
            />
          </span>
        </span>
        <template #icon>
          <ChevronRight class="pointer-events-none size-4 shrink-0 text-muted-foreground transition-transform duration-200" />
        </template>
      </UiAccordionTrigger>
      <UiAccordionContent class="border-t px-4 pt-6 pb-6 pl-11">
        <div class="grid gap-x-12 gap-y-3 lg:grid-cols-3">
          <section>
            <h3 class="mb-3 font-medium">
              Overview
            </h3>
            <dl class="grid grid-cols-[auto_1fr] content-start items-baseline gap-x-4 gap-y-3 lg:grid-cols-[6rem_1fr]">
              <dt class="text-muted-foreground/70">
                Outcome
              </dt>
              <dd class="flex flex-wrap items-center justify-end gap-x-2 gap-y-1 lg:justify-start">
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
              </dd>
              <dt class="text-muted-foreground/70">
                Duration
              </dt>
              <dd class="text-right tabular-nums lg:text-left">
                {{ step.durationSeconds === null ? '-' : formatDuration(step.durationSeconds) }}
              </dd>
              <dt class="text-muted-foreground/70">
                Started
              </dt>
              <dd class="text-right lg:text-left">
                <time
                  v-if="step.startedAt"
                  :datetime="step.startedAt"
                  :title="step.startedAt"
                >{{ formatDateTime(step.startedAt) }}</time>
                <template v-else>
                  -
                </template>
              </dd>
              <dt class="text-muted-foreground/70">
                Agent image
              </dt>
              <dd class="text-right font-mono wrap-anywhere lg:text-left">
                {{ step.agentImage ?? '-' }}
                <span
                  v-if="step.agentImageId"
                  class="mt-1.5 block text-xs text-muted-foreground"
                  :title="step.agentImageId"
                >{{ shortDigest(step.agentImageId) ?? '-' }}</span>
              </dd>
            </dl>
          </section>
          <section>
            <h3 class="mb-3 font-medium">
              Tokens
            </h3>
            <dl class="grid h-fit w-full grid-cols-[auto_1fr] content-start gap-x-8 gap-y-3 tabular-nums lg:w-fit lg:gap-y-1.5 lg:grid-cols-[auto_auto]">
              <dt class="text-muted-foreground/70">
                Input
              </dt>
              <dd class="text-right">
                {{ tokens(step.inputTokens) }}
              </dd>
              <dt class="text-muted-foreground/70">
                Output
              </dt>
              <dd class="text-right">
                {{ tokens(step.outputTokens) }}
              </dd>
              <dt class="text-muted-foreground/70">
                Cache read
              </dt>
              <dd class="text-right">
                {{ tokens(step.cacheReadInputTokens) }}
              </dd>
              <dt class="text-muted-foreground/70">
                Cache write
              </dt>
              <dd class="text-right">
                {{ tokens(step.cacheWriteInputTokens) }}
              </dd>
            </dl>
          </section>
          <section>
            <h3 class="mb-3 font-medium">
              Cost
            </h3>
            <dl class="grid h-fit w-full grid-cols-[auto_1fr] items-baseline gap-x-8 gap-y-3 lg:w-fit lg:grid-cols-[auto_auto]">
              <dt class="text-muted-foreground/70">
                Model
              </dt>
              <dd class="text-right wrap-anywhere">
                {{ step.model ?? '-' }}
              </dd>
              <dt class="text-muted-foreground/70">
                Total cost
              </dt>
              <dd class="text-right font-medium tabular-nums">
                {{ step.costUsd === null ? '-' : formatCostUsd(step.costUsd) }}
              </dd>
            </dl>
          </section>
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
      </UiAccordionContent>
    </UiAccordionItem>
  </UiAccordion>
</template>
