<script setup lang="ts">
import { ChevronRight, FileJson } from '@lucide/vue'
import { RUN_STATUSES } from '#shared/enums/run-status'
import { STEP_FAILURE_CAUSES } from '#shared/enums/step-failure-cause'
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
  turnCaps: RunDetail['stepTurnCaps']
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

// The run stores caps by workflow step name, but a step only reports its role. A second coder step
// is the conditional fix step, so it takes the 'coder-fix' cap.
// TODO(#115): this is a heuristic, not a lookup. It assumes the fix step is the second coder step
// and breaks if the workflow adds steps or repeats a role. The reliable fix is for GET /api/runs/{id}
// to expose the workflow step name on each step (the stored nodeId is internal and not exposed), so
// the cap can be read by name. Replace this computed with that lookup when the API has it.
const turnCapByStep = computed(() => {
  let coderSteps = 0
  return new Map(props.steps.map((step) => {
    const name = step.role === 'coder' && coderSteps++ > 0 ? 'coder-fix' : step.role
    return [step.id, props.turnCaps?.[name]]
  }))
})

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
        <div class="grid gap-x-12 gap-y-6 lg:grid-cols-3">
          <section>
            <h3 class="mb-4 text-xs font-medium tracking-wider text-primary uppercase">
              Overview
            </h3>
            <dl class="flex flex-col gap-4">
              <RunsField label="Step ID">
                <span class="font-mono wrap-anywhere">{{ step.id }}</span>
              </RunsField>
              <RunsField label="Outcome">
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
            <dl class="flex flex-col gap-4">
              <RunsField label="Started">
                <time
                  v-if="step.startedAt"
                  :datetime="step.startedAt"
                  :title="step.startedAt"
                >{{ formatDateTime(step.startedAt) }}</time>
                <template v-else>
                  -
                </template>
              </RunsField>
              <RunsField label="Duration">
                <span class="tabular-nums">{{ step.durationSeconds === null ? '-' : formatDuration(step.durationSeconds) }}</span>
              </RunsField>
              <RunsField
                v-if="turnCapByStep.get(step.id) !== undefined"
                label="Turn cap"
              >
                <span class="tabular-nums">{{ turnCapByStep.get(step.id) }}</span>
              </RunsField>
              <RunsField label="Agent image">
                <span class="font-mono wrap-anywhere">{{ step.agentImage ?? '-' }}</span>
                <span
                  v-if="step.agentImageId"
                  class="mt-1 block font-mono text-xs text-muted-foreground"
                  :title="step.agentImageId"
                >{{ shortDigest(step.agentImageId) ?? '-' }}</span>
              </RunsField>
            </dl>
          </section>
          <section>
            <h3 class="mb-4 text-xs font-medium tracking-wider text-primary uppercase">
              Usage
            </h3>
            <dl class="grid grid-cols-2 gap-x-6 gap-y-4 tabular-nums">
              <RunsField
                label="Total cost"
                class="col-span-2"
              >
                <span class="font-medium">{{ step.costUsd === null ? '-' : formatCostUsd(step.costUsd) }}</span>
              </RunsField>
              <RunsField
                label="Model"
                class="col-span-2"
              >
                <span class="wrap-anywhere">{{ step.model ?? '-' }}</span>
              </RunsField>
              <RunsField label="Input">
                {{ tokens(step.inputTokens) }}
              </RunsField>
              <RunsField label="Output">
                {{ tokens(step.outputTokens) }}
              </RunsField>
              <RunsField label="Cache read">
                {{ tokens(step.cacheReadInputTokens) }}
              </RunsField>
              <RunsField label="Cache write">
                {{ tokens(step.cacheWriteInputTokens) }}
              </RunsField>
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
