<script setup lang="ts">
import issueIcon from '@iconify-icons/octicon/issue-opened-24'
import pullRequestIcon from '@iconify-icons/octicon/git-pull-request-24'
import { Icon } from '@iconify/vue/offline'
import type { RunDetail } from '#shared/utils/zod-schemas/run-read.schema'
import { formatDuration, formatCostUsd, turnCapsByStep, type StepPanelTab } from '~/utils/runs'
import { formatDateTime } from '~/utils/format-date-time.utils'
import { formatRelativeTime } from '~/utils/format-relative-time.utils'

// The run page owns the URL, which says which step's panel is open and on which tab. This view shows
// that state and emits what the reader asks for.
const props = defineProps<{
  run: RunDetail
  selectedStepId?: string
  tab: StepPanelTab
}>()
const emit = defineEmits<{
  'select': [stepId: string]
  'close': []
  'update:tab': [tab: StepPanelTab]
}>()
const now = useStableNow('run-detail:now')

const selectedStep = computed(() => props.run.steps.find(step => step.id === props.selectedStepId))
const turnCapByStep = computed(() => turnCapsByStep(props.run.steps, props.run.stepTurnCaps))
</script>

<template>
  <div class="space-y-8">
    <div class="space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div class="min-w-0 flex-1">
          <h1 class="text-3xl font-semibold">
            Workflow Run
          </h1>
          <p class="mt-1 text-xs break-all text-muted-foreground/60">
            ID <span class="font-mono">{{ run.id }}</span>
          </p>
        </div>
      </div>
      <dl class="flex flex-wrap gap-x-16 gap-y-4 py-1 text-sm">
        <RunsField label="Status">
          <RunsStatusDot
            :status="run.status"
            class="font-normal"
          />
        </RunsField>
        <RunsField label="Started">
          <time
            :datetime="run.createdAt"
            :title="formatRelativeTime(run.createdAt, now)"
          >{{ formatDateTime(run.createdAt) }}</time>
        </RunsField>
        <RunsField label="Total duration">
          <span class="font-normal tabular-nums">{{ run.durationSeconds === null ? '-' : formatDuration(run.durationSeconds) }}</span>
        </RunsField>
        <RunsField label="Total cost">
          <span class="font-normal tabular-nums">{{ formatCostUsd(run.costUsd) }}</span>
        </RunsField>
      </dl>
    </div>

    <div class="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
      <UiCard class="min-w-0 gap-0 bg-transparent py-0 shadow-none">
        <UiCardHeader class="grid-rows-1 gap-0 border-b px-4 py-3 [.border-b]:pb-3">
          <h2 class="flex items-start gap-2 text-sm font-medium">
            <Icon
              :icon="issueIcon"
              class="mt-0.5 size-5 shrink-0"
              aria-hidden="true"
            />
            <component
              :is="run.issueNumber !== null ? 'a' : 'span'"
              :href="run.issueNumber !== null ? `https://github.com/${run.repository}/issues/${run.issueNumber}` : undefined"
              class="min-w-0 wrap-anywhere"
              :class="run.issueNumber !== null ? 'hover:underline focus-visible:outline-2 focus-visible:outline-ring' : ''"
            >
              {{ run.issueNumber !== null ? `#${run.issueNumber} ` : '' }}{{ run.issue?.title || 'Issue' }}
            </component>
          </h2>
        </UiCardHeader>
        <UiCardContent class="px-4 py-4">
          <RunsMarkdown
            v-if="run.issue?.tldr"
            :source="run.issue.tldr"
            class="text-muted-foreground"
          />
          <p
            v-else
            class="text-sm text-muted-foreground"
          >
            Issue summary not available.
          </p>
        </UiCardContent>
      </UiCard>
      <UiCard class="min-w-0 gap-0 bg-transparent py-0 shadow-none">
        <UiCardHeader class="grid-rows-1 gap-0 border-b px-4 py-3 [.border-b]:pb-3">
          <h2 class="flex items-start gap-2 text-sm font-medium">
            <Icon
              :icon="pullRequestIcon"
              class="mt-0.5 size-5 shrink-0"
              aria-hidden="true"
            />
            <component
              :is="run.prUrl ? 'a' : 'span'"
              :href="run.prUrl ?? undefined"
              class="min-w-0 wrap-anywhere"
              :class="run.prUrl ? 'hover:underline focus-visible:outline-2 focus-visible:outline-ring' : ''"
            >
              {{ run.prUrl ? `#${run.prUrl.split('/').at(-1)} ` : '' }}{{ run.pullRequest?.title || 'Pull request' }}
            </component>
          </h2>
        </UiCardHeader>
        <UiCardContent class="px-4 py-4">
          <RunsMarkdown
            v-if="run.pullRequest?.tldr"
            :source="run.pullRequest.tldr"
            class="text-muted-foreground"
          />
          <p
            v-else
            class="text-sm text-muted-foreground"
          >
            Pull request summary not available.
          </p>
        </UiCardContent>
      </UiCard>
    </div>

    <RunsFlow
      v-if="run.steps.length"
      :steps="run.steps"
      :repository="run.repository"
      :issue-number="run.issueNumber"
      :pr-url="run.prUrl"
      :branch="run.branch"
      :issue-title="run.issue?.title"
      :pr-title="run.pullRequest?.title"
      :selected-step-id="selectedStepId"
      @select="emit('select', $event)"
    />
    <p
      v-else
      class="text-sm text-muted-foreground"
    >
      No steps recorded yet.
    </p>

    <section
      v-if="run.assessment"
      class="space-y-3 text-sm"
      aria-labelledby="run-assessment-heading"
    >
      <h2
        id="run-assessment-heading"
        class="font-semibold"
      >
        Planner assessment
      </h2>
      <dl class="flex flex-wrap gap-x-12 gap-y-3">
        <RunsField label="Kind">
          {{ run.assessment.kind }}
        </RunsField>
        <RunsField label="Size">
          {{ run.assessment.size }} · {{ run.assessment.estimatedMinutes }} min
        </RunsField>
        <RunsField label="Specification">
          {{ run.assessment.specification }}
        </RunsField>
      </dl>
      <RunsMarkdown
        v-if="run.assessment.rationale"
        :source="run.assessment.rationale"
        class="text-muted-foreground"
      />
    </section>

    <ClientOnly>
      <RunsStepPanel
        v-if="selectedStep"
        :tab="tab"
        :run-id="run.id"
        :step="selectedStep"
        :turn-cap="turnCapByStep.get(selectedStep.id)"
        :workflows-version="run.workflowsVersion"
        @update:tab="emit('update:tab', $event)"
        @close="emit('close')"
      />
    </ClientOnly>
  </div>
</template>
