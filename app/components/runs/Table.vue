<script setup lang="ts">
import { GitPullRequestArrow } from '@lucide/vue'
import type { RunSummary } from '#shared/utils/zod-schemas/run-read.schema'
import { formatRelativeTime } from '~/utils/format-relative-time.utils'
import { formatCostUsd, formatDuration } from '~/utils/runs'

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
          <UiTableHead
            scope="col"
            class="text-right"
          >
            Duration
          </UiTableHead>
          <UiTableHead
            scope="col"
            class="pl-6"
          >
            Issue
          </UiTableHead>
          <UiTableHead scope="col">
            PR
          </UiTableHead>
          <UiTableHead scope="col">
            Workflow
          </UiTableHead>
          <UiTableHead
            scope="col"
            class="text-right"
          >
            Cost
          </UiTableHead>
          <UiTableHead
            scope="col"
            class="pl-8"
          >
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
            <RunsStatusDot
              :status="run.status"
              :class="run.status !== null ? 'font-medium' : ''"
            />
          </UiTableCell>
          <UiTableCell class="text-right tabular-nums">
            <template v-if="run.durationSeconds !== null">
              {{ formatDuration(run.durationSeconds) }}
            </template>
            <span
              v-else
              class="text-muted-foreground/50"
            >-</span>
          </UiTableCell>
          <UiTableCell class="pl-6">
            <a
              v-if="run.issueNumber !== null"
              :href="`https://github.com/${run.repository}/issues/${run.issueNumber}`"
              :aria-label="`GitHub issue ${run.issueNumber} in ${run.repository}`"
              class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
            >
              <span><span class="mr-0.5">#</span>{{ run.issueNumber }}</span>
            </a>
            <span
              v-else
              class="text-muted-foreground/50"
            >-</span>
          </UiTableCell>
          <UiTableCell>
            <a
              v-if="run.prUrl"
              :href="run.prUrl"
              :aria-label="`GitHub pull request ${run.prUrl.split('/').at(-1)}`"
              class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
            >
              <GitPullRequestArrow
                class="size-3.5"
                aria-hidden="true"
              />
              {{ run.prUrl.split('/').at(-1) }}
            </a>
            <span
              v-else
              class="text-muted-foreground/50"
            >-</span>
          </UiTableCell>
          <UiTableCell>
            <RunsStageProgressIndicators
              :steps="run.steps"
              :pr-url="run.prUrl"
            />
          </UiTableCell>
          <UiTableCell class="text-right tabular-nums">
            {{ formatCostUsd(run.costUsd) }}
          </UiTableCell>
          <UiTableCell class="pl-8">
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
