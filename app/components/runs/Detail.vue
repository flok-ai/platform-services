<script setup lang="ts">
import type { RunDetail } from '#shared/utils/zod-schemas/run-read.schema'
import { formatDuration, formatCostUsd, turnCapsByStep } from '~/utils/runs'
import { formatDateTime } from '~/utils/format-date-time.utils'
import { formatRelativeTime } from '~/utils/format-relative-time.utils'

const props = defineProps<{ run: RunDetail }>()
const now = useStableNow('run-detail:now')

const selectedStepId = ref<string | null>(null)
const selectedStep = computed(() => props.run.steps.find(step => step.id === selectedStepId.value))
const turnCapByStep = computed(() => turnCapsByStep(props.run.steps, props.run.stepTurnCaps))
</script>

<template>
  <div class="space-y-8">
    <div class="space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div class="min-w-0">
          <h1 class="text-3xl font-semibold">
            Workflow Run
          </h1>
          <p class="mt-1 text-xs break-all text-muted-foreground/60">
            ID <span class="font-mono">{{ run.id }}</span>
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <UiButton
            v-if="run.issueNumber !== null"
            as-child
            size="sm"
            class="bg-blue-600 font-normal text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
          >
            <a :href="`https://github.com/${run.repository}/issues/${run.issueNumber}`">Issue #{{ run.issueNumber }}</a>
          </UiButton>
          <UiButton
            v-if="run.prUrl"
            as-child
            size="sm"
            class="bg-blue-600 font-normal text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
          >
            <a :href="run.prUrl">PR #{{ run.prUrl.split('/').at(-1) }}</a>
          </UiButton>
        </div>
      </div>
      <dl class="flex flex-wrap gap-x-16 gap-y-4 py-1 text-sm">
        <RunsField label="Status">
          <RunsStatusDot
            :status="run.status"
            class="font-semibold"
          />
        </RunsField>
        <RunsField label="Started">
          <time
            :datetime="run.createdAt"
            :title="formatRelativeTime(run.createdAt, now)"
          >{{ formatDateTime(run.createdAt) }}</time>
        </RunsField>
        <RunsField label="Total duration">
          <span class="font-semibold tabular-nums">{{ run.durationSeconds === null ? '-' : formatDuration(run.durationSeconds) }}</span>
        </RunsField>
        <RunsField label="Total cost">
          <span class="font-semibold tabular-nums">{{ formatCostUsd(run.costUsd) }}</span>
        </RunsField>
      </dl>
    </div>

    <RunsFlow
      v-if="run.steps.length"
      :steps="run.steps"
      :repository="run.repository"
      :issue-number="run.issueNumber"
      :pr-url="run.prUrl"
      :selected-step-id="selectedStepId"
      @select="selectedStepId = $event"
    />
    <p
      v-else
      class="text-sm text-muted-foreground"
    >
      No steps recorded yet.
    </p>

    <dl class="text-sm">
      <RunsField label="Workflows version">
        <span class="font-mono wrap-anywhere">{{ run.workflowsVersion ?? '-' }}</span>
      </RunsField>
    </dl>

    <RunsStepPanel
      v-if="selectedStep"
      :run-id="run.id"
      :project-slug="run.projectSlug"
      :repository-slug="run.repositorySlug"
      :step="selectedStep"
      :turn-cap="turnCapByStep.get(selectedStep.id)"
      @close="selectedStepId = null"
    />
  </div>
</template>
