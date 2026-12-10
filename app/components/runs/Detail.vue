<script setup lang="ts">
import type { RunDetail } from '#shared/utils/zod-schemas/run-read.schema'
import { formatDuration, formatCostUsd } from '~/utils/runs'
import { formatDateTime } from '~/utils/format-date-time.utils'
import { formatRelativeTime } from '~/utils/format-relative-time.utils'

defineProps<{ run: RunDetail }>()
const now = useStableNow('run-detail:now')
</script>

<template>
  <div class="space-y-8">
    <div class="space-y-3">
      <h1 class="text-xl font-semibold">
        Workflow Run
      </h1>
      <div class="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <RunsStatusDot
          :status="run.status"
          :class="run.status !== null ? 'font-medium' : ''"
        />
        <RunsStageProgressIndicators
          :steps="run.steps"
          :pr-url="run.prUrl"
        />
        <span class="text-muted-foreground/80 tabular-nums">
          {{ run.durationSeconds === null ? '-' : formatDuration(run.durationSeconds) }}
        </span>
        <span class="text-muted-foreground/80 tabular-nums">{{ formatCostUsd(run.costUsd) }}</span>
        <time
          :datetime="run.createdAt"
          :title="run.createdAt"
          class="text-muted-foreground/80"
        >{{ formatRelativeTime(run.createdAt, now) }}</time>
        <RunsIssueLink
          v-if="run.issueNumber !== null"
          :repository="run.repository"
          :issue-number="run.issueNumber"
        />
        <RunsPullRequestLink
          v-if="run.prUrl"
          :pr-url="run.prUrl"
        />
      </div>
      <dl class="flex flex-wrap gap-x-10 gap-y-4 pt-2 text-sm">
        <RunsField label="Run ID">
          <span class="font-mono wrap-anywhere">{{ run.id }}</span>
        </RunsField>
        <RunsField label="Created">
          <time :datetime="run.createdAt">{{ formatDateTime(run.createdAt) }}</time>
        </RunsField>
        <RunsField label="Workflows version">
          <span class="font-mono wrap-anywhere">{{ run.workflowsVersion ?? '-' }}</span>
        </RunsField>
      </dl>
    </div>

    <div class="space-y-3">
      <h2 class="text-lg font-semibold">
        Steps
      </h2>
      <RunsStepList
        v-if="run.steps.length"
        :project-slug="run.projectSlug"
        :repository-slug="run.repositorySlug"
        :run-id="run.id"
        :steps="run.steps"
        :turn-caps="run.stepTurnCaps"
      />
      <p
        v-else
        class="text-sm text-muted-foreground"
      >
        No steps recorded yet.
      </p>
    </div>
  </div>
</template>
