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
    <div class="space-y-5">
      <div>
        <p class="font-mono text-xs break-all text-muted-foreground/60">
          {{ run.id }}
        </p>
        <div class="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h1 class="text-3xl font-semibold">
            Workflow Run
          </h1>
          <div class="flex flex-wrap items-center gap-2">
            <UiButton
              v-if="run.issueNumber !== null"
              as-child
              variant="outline"
              size="sm"
              class="font-normal"
            >
              <a :href="`https://github.com/${run.repository}/issues/${run.issueNumber}`">Issue #{{ run.issueNumber }}</a>
            </UiButton>
            <UiButton
              v-if="run.prUrl"
              as-child
              variant="outline"
              size="sm"
              class="font-normal"
            >
              <a :href="run.prUrl">PR #{{ run.prUrl.split('/').at(-1) }}</a>
            </UiButton>
          </div>
        </div>
      </div>
      <dl class="flex flex-wrap gap-x-16 gap-y-4 rounded-lg border bg-card px-6 py-5 text-sm">
        <RunsField label="Status">
          <RunsStatusDot
            :status="run.status"
            class="font-semibold"
          />
        </RunsField>
        <RunsField label="Total duration">
          <span class="font-semibold tabular-nums">{{ run.durationSeconds === null ? '-' : formatDuration(run.durationSeconds) }}</span>
        </RunsField>
        <RunsField label="Total cost">
          <span class="font-semibold tabular-nums">{{ formatCostUsd(run.costUsd) }}</span>
        </RunsField>
        <RunsField label="Started">
          <time
            :datetime="run.createdAt"
            :title="formatRelativeTime(run.createdAt, now)"
          >{{ formatDateTime(run.createdAt) }}</time>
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
