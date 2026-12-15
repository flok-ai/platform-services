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
          <h1 class="text-3xl font-semibold wrap-anywhere">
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
      <div
        v-if="run.issueNumber !== null || run.prUrl"
        class="flex min-w-0 flex-wrap items-center gap-2"
      >
        <UiButton
          v-if="run.issueNumber !== null"
          as-child
          size="sm"
          variant="secondary"
          class="h-auto max-w-full justify-start border border-slate-300 bg-slate-100 py-2 font-normal whitespace-normal text-slate-600 hover:bg-slate-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          <a
            :href="`https://github.com/${run.repository}/issues/${run.issueNumber}`"
            :aria-label="`Issue #${run.issueNumber}${run.issue?.title ? ': ' + run.issue.title : ''}`"
          >
            <Icon
              :icon="issueIcon"
              class="size-4 shrink-0"
              aria-hidden="true"
            />
            <span class="shrink-0">#{{ run.issueNumber }}</span>
            <span
              v-if="run.issue?.title"
              class="min-w-0 text-left wrap-anywhere"
            >{{ run.issue.title }}</span>
          </a>
        </UiButton>
        <UiButton
          v-if="run.prUrl"
          as-child
          size="sm"
          variant="secondary"
          class="h-auto max-w-full justify-start border border-slate-300 bg-slate-100 py-2 font-normal whitespace-normal text-slate-600 hover:bg-slate-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          <a
            :href="run.prUrl"
            :aria-label="`Pull request #${run.prUrl.split('/').at(-1)}${run.pullRequest?.title ? ': ' + run.pullRequest.title : ''}`"
          >
            <Icon
              :icon="pullRequestIcon"
              class="size-4 shrink-0"
              aria-hidden="true"
            />
            <span class="shrink-0">#{{ run.prUrl.split('/').at(-1) }}</span>
            <span
              v-if="run.pullRequest?.title"
              class="min-w-0 text-left wrap-anywhere"
            >{{ run.pullRequest.title }}</span>
          </a>
        </UiButton>
      </div>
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
      v-if="run.issue?.title || run.pullRequest?.title"
      class="space-y-3"
    >
      <h2
        v-if="run.issue?.title"
        class="text-xl font-semibold wrap-anywhere"
      >
        {{ run.issue.title }}
      </h2>
      <p
        v-if="run.pullRequest?.title"
        class="text-sm wrap-anywhere text-muted-foreground"
      >
        {{ run.pullRequest.title }}
      </p>
    </section>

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
          {{ run.assessment.size }}
        </RunsField>
        <RunsField label="Specification">
          {{ run.assessment.specification }}
        </RunsField>
      </dl>
      <p
        v-if="run.assessment.rationale"
        class="whitespace-pre-wrap wrap-anywhere text-muted-foreground"
      >
        {{ run.assessment.rationale }}
      </p>
    </section>

    <dl class="text-sm">
      <RunsField label="Workflows version">
        <span class="font-mono wrap-anywhere">{{ run.workflowsVersion ?? '-' }}</span>
      </RunsField>
    </dl>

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
