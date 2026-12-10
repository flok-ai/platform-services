<script setup lang="ts">
import type { Project } from '#shared/utils/zod-schemas/project-read.schema'

defineProps<{ projects: Project[] }>()

const dateFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
// The project total is the sum of its repositories' counts, so no extra data is read.
const totalRuns = (project: Project) => project.repositories.reduce((sum, repository) => sum + repository.runCount, 0)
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
          class="text-sm text-muted-foreground"
        >
          {{ project.description }}
        </p>
        <p class="text-sm text-muted-foreground">
          {{ totalRuns(project) }} {{ totalRuns(project) === 1 ? 'run' : 'runs' }}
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
          <div class="flex items-center gap-2 text-sm text-muted-foreground">
            <template v-if="repository.lastRun">
              <RunsStatusBadge :status="repository.lastRun.status" />
              <NuxtLink
                :to="`/${project.slug}/${repository.slug}/runs/${repository.lastRun.id}`"
                :aria-label="`Last run ${repository.lastRun.id}`"
                class="underline"
              >
                <time :datetime="repository.lastRun.createdAt">{{ dateFormat.format(new Date(repository.lastRun.createdAt)) }}</time>
              </NuxtLink>
            </template>
            <span v-else>No runs</span>
            <span class="tabular-nums">· {{ repository.runCount }} {{ repository.runCount === 1 ? 'run' : 'runs' }}</span>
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
