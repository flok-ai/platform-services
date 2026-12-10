<script setup lang="ts">
import { RUN_STATUSES } from '#shared/enums/run-status'
import type { RunStatus } from '#shared/utils/zod-schemas/run.schema'
import type { Project } from '#shared/utils/zod-schemas/project-read.schema'
import { formatCost, formatDuration } from '~/utils/runs'
import { formatRelativeTime } from '~/utils/format-relative-time.utils'

defineProps<{ projects: Project[] }>()

// Shared through payload state so server and client render the same relative times.
const now = useState('projects:now', () => Date.now())
const dotColors = {
  [RUN_STATUSES.SUCCEEDED]: 'bg-green-500',
  [RUN_STATUSES.FAILED]: 'bg-red-500',
  [RUN_STATUSES.ERROR]: 'bg-red-500',
} as const satisfies Record<RunStatus, string>
const statusLabel = (status: RunStatus | null) => status ?? 'Not reported'
const plural = (count: number) => `${count} ${count === 1 ? 'run' : 'runs'}`
const usd = (costUsd: number) => `${formatCost(costUsd).replace('$', '')} USD`
</script>

<template>
  <div class="flex flex-col gap-4">
    <section
      v-for="project in projects"
      :key="project.id"
      :aria-labelledby="`project-${project.id}`"
      class="min-w-0 rounded-md border bg-card"
    >
      <header class="border-b px-4 py-3">
        <h2
          :id="`project-${project.id}`"
          class="font-semibold"
        >
          <NuxtLink
            :to="`/${project.slug}/runs`"
            class="underline"
          >
            {{ project.name }}
          </NuxtLink>
        </h2>
        <p
          v-if="project.description"
          class="mt-1 text-sm text-muted-foreground/80"
        >
          {{ project.description }}
        </p>
      </header>
      <ul
        v-if="project.repositories.length"
        class="divide-y"
      >
        <li
          v-for="repository in project.repositories"
          :key="repository.id"
          class="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-4 py-3"
        >
          <div class="min-w-0">
            <NuxtLink
              :to="`/${project.slug}/${repository.slug}/runs`"
              class="font-mono text-sm underline"
            >
              {{ repository.fullName }}
            </NuxtLink>
            <p
              v-if="repository.description"
              class="text-sm text-muted-foreground"
            >
              {{ repository.description }}
            </p>
          </div>
          <!-- Fixed columns so counts, statuses and figures line up across rows. -->
          <div class="grid shrink-0 grid-cols-[4rem_5.75rem_5.75rem_4rem_5.75rem_6.75rem] items-center gap-x-2 text-sm text-muted-foreground">
            <span class="text-right tabular-nums">{{ plural(repository.runCount) }}</span>
            <template v-if="repository.lastRun">
              <span class="pl-8">Last run</span>
              <span class="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  class="size-2 shrink-0 rounded-full"
                  :class="repository.lastRun.status === null ? 'bg-gray-400' : dotColors[repository.lastRun.status]"
                />
                <NuxtLink
                  :to="`/${project.slug}/${repository.slug}/runs/${repository.lastRun.id}`"
                  :aria-label="`Last run ${repository.lastRun.id}: ${statusLabel(repository.lastRun.status)}`"
                  class="text-foreground underline"
                >
                  {{ statusLabel(repository.lastRun.status) }}
                </NuxtLink>
              </span>
              <span class="text-right tabular-nums">{{ repository.lastRun.durationSeconds === null ? '—' : formatDuration(repository.lastRun.durationSeconds) }}</span>
              <span class="text-right tabular-nums">{{ usd(repository.lastRun.costUsd) }}</span>
              <time
                class="text-right"
                :datetime="repository.lastRun.createdAt"
                :title="repository.lastRun.createdAt"
              >{{ formatRelativeTime(repository.lastRun.createdAt, now) }}</time>
            </template>
          </div>
        </li>
      </ul>
      <p
        v-else
        class="px-4 py-3 text-sm text-muted-foreground"
      >
        No repositories.
      </p>
    </section>
  </div>
</template>
