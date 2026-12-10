<script setup lang="ts">
import { GitPullRequestArrow } from '@lucide/vue'
import {
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
} from '@tanstack/vue-table'
import type { RunSummary } from '#shared/utils/zod-schemas/run-read.schema'
import { formatRelativeTime } from '~/utils/format-relative-time.utils'
import { formatCostUsd, formatDuration, formatPageRange } from '~/utils/runs'

const emit = defineEmits<{
  range: [range: {
    first: number
    last: number
    total: number
  }]
}>()
const props = defineProps<{
  runs: RunSummary[]
  hideProject?: boolean
  hideRepository?: boolean
}>()

const PAGE_SIZE = 10

// Only status, duration, cost and created sort; the other columns render straight from the row.
// Runs without a value (not reported, no duration) always sort last, in either direction.
const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
  sortFns: {
    basic: sortFn_basic,
    text: sortFn_text,
  },
})
const columns = [
  {
    id: 'status',
    accessorFn: (run: RunSummary) => run.status ?? undefined,
    sortFn: 'text',
    sortUndefined: 'last',
  },
  {
    id: 'duration',
    accessorFn: (run: RunSummary) => run.durationSeconds ?? undefined,
    sortFn: 'basic',
    sortUndefined: 'last',
  },
  {
    id: 'cost',
    accessorFn: (run: RunSummary) => run.costUsd,
    sortFn: 'basic',
  },
  {
    id: 'created',
    accessorFn: (run: RunSummary) => Date.parse(run.createdAt),
    sortFn: 'basic',
  },
] as const
const table = useTable({
  features,
  columns,
  data: computed(() => props.runs),
  initialState: {
    pagination: {
      pageIndex: 0,
      pageSize: PAGE_SIZE,
    },
  },
})
const pagination = computed(() => {
  const { pageIndex, pageSize } = table.atoms.pagination.get()
  const total = table.getRowCount()
  return {
    first: total === 0 ? 0 : pageIndex * pageSize + 1,
    last: Math.min((pageIndex + 1) * pageSize, total),
    total,
  }
})
// Lets the page heading show the same range as the footer.
watch(pagination, range => emit('range', range), { immediate: true })
const sortState = (id: string) => table.getColumn(id)?.getIsSorted() ?? false
const ariaSort = (id: string) => {
  const sorted = sortState(id)
  if (sorted === 'asc') {
    return 'ascending'
  }
  return sorted === 'desc' ? 'descending' : undefined
}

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
            :aria-sort="ariaSort('status')"
          >
            <RunsSortHeader
              label="Status"
              :sorted="sortState('status')"
              @toggle="table.getColumn('status')?.toggleSorting()"
            />
          </UiTableHead>
          <UiTableHead
            scope="col"
            class="pl-6 text-right"
            :aria-sort="ariaSort('duration')"
          >
            <RunsSortHeader
              label="Duration"
              align-right
              :sorted="sortState('duration')"
              @toggle="table.getColumn('duration')?.toggleSorting()"
            />
          </UiTableHead>
          <UiTableHead
            scope="col"
            class="pl-6 text-right"
            :aria-sort="ariaSort('cost')"
          >
            <RunsSortHeader
              label="Cost"
              align-right
              :sorted="sortState('cost')"
              @toggle="table.getColumn('cost')?.toggleSorting()"
            />
          </UiTableHead>
          <UiTableHead
            scope="col"
            class="pl-8 text-right"
            :aria-sort="ariaSort('created')"
          >
            <RunsSortHeader
              label="Created"
              align-right
              :sorted="sortState('created')"
              @toggle="table.getColumn('created')?.toggleSorting()"
            />
          </UiTableHead>
        </UiTableRow>
      </UiTableHeader>
      <UiTableBody>
        <UiTableRow
          v-for="{ original: run } in table.getRowModel().rows"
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
          <UiTableCell>
            <RunsStatusDot
              :status="run.status"
              :class="run.status !== null ? 'font-medium' : ''"
            />
          </UiTableCell>
          <UiTableCell class="pl-6 text-right tabular-nums">
            <template v-if="run.durationSeconds !== null">
              {{ formatDuration(run.durationSeconds) }}
            </template>
            <span
              v-else
              class="text-muted-foreground/50"
            >-</span>
          </UiTableCell>
          <UiTableCell class="pl-6 text-right tabular-nums">
            {{ formatCostUsd(run.costUsd) }}
          </UiTableCell>
          <UiTableCell class="pl-8 text-right">
            <time
              :datetime="run.createdAt"
              :title="run.createdAt"
            >{{ formatRelativeTime(run.createdAt, now) }}</time>
          </UiTableCell>
        </UiTableRow>
      </UiTableBody>
    </UiTable>
    <div
      v-if="table.getPageCount() > 1"
      class="flex flex-col items-center gap-2 border-t px-4 py-2 text-sm text-muted-foreground sm:flex-row sm:justify-between"
    >
      <span class="text-muted-foreground/70 tabular-nums">
        {{ formatPageRange(pagination.first, pagination.last, pagination.total) }}
      </span>
      <div class="flex items-center gap-2">
        <UiButton
          variant="outline"
          size="sm"
          :disabled="!table.getCanPreviousPage()"
          @click="table.previousPage()"
        >
          Previous
        </UiButton>
        <UiButton
          variant="outline"
          size="sm"
          :disabled="!table.getCanNextPage()"
          @click="table.nextPage()"
        >
          Next
        </UiButton>
      </div>
    </div>
  </div>
</template>
