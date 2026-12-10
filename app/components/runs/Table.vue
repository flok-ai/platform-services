<script setup lang="ts">
import type { RunSummary } from '#shared/utils/zod-schemas/run-read.schema'
import { formatRelativeTime } from '~/utils/format-relative-time.utils'
import { formatCost, formatDuration } from '~/utils/runs'

defineProps<{
  runs: RunSummary[]
  hideProject?: boolean
  hideRepository?: boolean
}>()

// Shared through payload state so server and client render the same relative times, then
// refreshed once mounted so a revisited page does not show times from the first visit.
const now = useState('runs-table:now', () => Date.now())
onMounted(() => {
  now.value = Date.now()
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
          <UiTableHead
            v-if="!hideProject"
            scope="col"
          >
            Project
          </UiTableHead>
          <UiTableHead
            v-if="!hideRepository"
            scope="col"
          >
            Repository
          </UiTableHead>
          <UiTableHead scope="col">
            Status
          </UiTableHead>
          <UiTableHead scope="col">
            Workflow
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
            Cost (USD)
          </UiTableHead>
          <UiTableHead scope="col">
            Created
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
          <UiTableCell v-if="!hideProject">
            {{ run.projectName }}
          </UiTableCell>
          <UiTableCell v-if="!hideRepository">
            {{ run.repository }}
          </UiTableCell>
          <UiTableCell>
            <span class="inline-flex items-baseline gap-2">
              <RunsStatusDot :status="run.status" />
              <span
                v-if="run.durationSeconds !== null"
                class="text-sm text-muted-foreground/70 tabular-nums"
              >{{ formatDuration(run.durationSeconds) }}</span>
            </span>
          </UiTableCell>
          <UiTableCell>
            <RunsStageProgressCircles
              :steps="run.steps"
              :pr-url="run.prUrl"
            />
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
            {{ formatCost(run.costUsd) }}
          </UiTableCell>
          <UiTableCell>
            <time
              :datetime="run.createdAt"
              :title="run.createdAt"
            >{{ formatRelativeTime(run.createdAt, now) }}</time>
          </UiTableCell>
        </UiTableRow>
      </UiTableBody>
    </UiTable>
  </div>
</template>
