<script setup lang="ts">
import type { RunSummary } from '#shared/utils/zod-schemas/run-read.schema'

defineProps<{ runs: RunSummary[] }>()

const dateFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const usdFormat = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
})

const statusVariants = {
  Succeeded: 'secondary',
  Failed: 'destructive',
  Error: 'destructive',
} as const

function formatDuration(seconds: number) {
  const rounded = Math.round(seconds)
  const hours = Math.floor(rounded / 3600)
  const minutes = Math.floor(rounded / 60) % 60
  const remainder = rounded % 60
  if (hours) {
    return `${hours}h ${minutes}m ${remainder}s`
  }
  return minutes ? `${minutes}m ${remainder}s` : `${remainder}s`
}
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
          <UiTableHead scope="col">
            Repository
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
              :to="`/runs/${run.id}`"
              :aria-label="`View run ${run.id}`"
              class="font-mono underline"
            >
              {{ run.id.slice(0, 8) }}…
            </NuxtLink>
          </UiTableCell>
          <UiTableCell>
            <UiBadge :variant="run.status === null ? 'outline' : statusVariants[run.status]">
              {{ run.status ?? 'Not reported' }}
            </UiBadge>
          </UiTableCell>
          <UiTableCell>{{ run.repository ?? '—' }}</UiTableCell>
          <UiTableCell>
            <a
              v-if="run.repository && run.issueNumber !== null"
              :href="`https://github.com/${run.repository}/issues/${run.issueNumber}`"
              :aria-label="`GitHub issue ${run.issueNumber} in ${run.repository}`"
              class="underline"
            >
              #{{ run.issueNumber }}
            </a>
            <template v-else>
              {{ run.issueNumber === null ? '—' : `#${run.issueNumber}` }}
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
            {{ run.costUsd > 0 && run.costUsd < 0.01 ? '<$0.01' : usdFormat.format(run.costUsd) }}
          </UiTableCell>
          <UiTableCell>
            <time :datetime="run.createdAt">{{ dateFormat.format(new Date(run.createdAt)) }}</time>
          </UiTableCell>
        </UiTableRow>
      </UiTableBody>
    </UiTable>
  </div>
</template>
