<script setup lang="ts">
import type { RunSummary } from '#shared/utils/zod-schemas/run-read.schema'
import { formatCost, formatDuration } from '~/utils/runs'

defineProps<{
  runs: RunSummary[]
  hideProject?: boolean
  hideRepository?: boolean
}>()

const dateFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
</script>

<template>
  <div class="min-w-0 rounded-md border bg-card">
    <UiTable aria-label="Run history">
      <UiTableHeader>
        <UiTableRow>
          <UiTableHead scope="col">
            Run
          </UiTableHead>
          <UiTableHead scope="col">
            Status
          </UiTableHead>
          <UiTableHead
            v-if="!hideRepository"
            scope="col"
          >
            Repository
          </UiTableHead>
          <UiTableHead
            v-if="!hideProject"
            scope="col"
          >
            Project
          </UiTableHead>
          <UiTableHead scope="col">
            Issue
          </UiTableHead>
          <UiTableHead scope="col">
            PR
          </UiTableHead>
          <UiTableHead
            scope="col"
            class="text-right"
          >
            Duration
          </UiTableHead>
          <UiTableHead
            scope="col"
            class="text-right"
          >
            Cost (USD)
          </UiTableHead>
          <UiTableHead scope="col">
            Created (UTC)
          </UiTableHead>
        </UiTableRow>
      </UiTableHeader>
      <UiTableBody>
        <UiTableRow
          v-for="run in runs"
          :key="run.id"
        >
          <UiTableCell>
            <NuxtLink
              :to="`/${run.projectSlug}/${run.repositorySlug}/runs/${run.id}`"
              :aria-label="`View run ${run.id}`"
              class="font-mono underline"
            >
              {{ run.id.slice(0, 8) }}…
            </NuxtLink>
          </UiTableCell>
          <UiTableCell>
            <RunsStatusBadge :status="run.status" />
          </UiTableCell>
          <UiTableCell v-if="!hideRepository">
            {{ run.repository }}
          </UiTableCell>
          <UiTableCell v-if="!hideProject">
            {{ run.projectName }}
          </UiTableCell>
          <UiTableCell>
            <a
              v-if="run.issueNumber !== null"
              :href="`https://github.com/${run.repository}/issues/${run.issueNumber}`"
              :aria-label="`GitHub issue ${run.issueNumber} in ${run.repository}`"
              class="underline"
            >
              #{{ run.issueNumber }}
            </a>
            <template v-else>
              —
            </template>
          </UiTableCell>
          <UiTableCell>
            <a
              v-if="run.prUrl"
              :href="run.prUrl"
              :aria-label="`GitHub pull request ${run.prUrl.split('/').at(-1)}`"
              class="underline"
            >
              #{{ run.prUrl.split('/').at(-1) }}
            </a>
            <template v-else>
              —
            </template>
          </UiTableCell>
          <UiTableCell class="text-right tabular-nums">
            {{ run.durationSeconds === null ? '—' : formatDuration(run.durationSeconds) }}
          </UiTableCell>
          <UiTableCell class="text-right tabular-nums">
            {{ formatCost(run.costUsd) }}
          </UiTableCell>
          <UiTableCell>
            <time :datetime="run.createdAt">{{ dateFormat.format(new Date(run.createdAt)) }}</time>
          </UiTableCell>
        </UiTableRow>
      </UiTableBody>
    </UiTable>
  </div>
</template>
