<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { useProjectsStore } from '~/stores/projects.store'
import { useRunsStore } from '~/stores/runs.store'

type Crumb = {
  label: string
  to?: string
  technical?: boolean
}

const route = useRoute()
const runsStore = useRunsStore()
const projectsStore = useProjectsStore()

const crumbs = computed<Crumb[]>(() => {
  const title = route.meta.breadcrumb
  if (typeof title !== 'string') {
    return []
  }
  const {
    projectId, runId, stepId,
  } = route.params
  if (typeof projectId === 'string') {
    const project = projectsStore.getProjectById(projectId.toLowerCase())
    return [
      {
        label: 'Projects',
        to: '/projects',
      },
      {
        label: project?.name ?? projectId,
        technical: !project,
      },
      { label: title },
    ]
  }
  if (typeof runId !== 'string') {
    return [{ label: title }]
  }

  const runs: Crumb = {
    label: 'Runs',
    to: '/runs',
  }
  const run: Crumb = {
    label: runId,
    technical: true,
  }
  if (typeof stepId !== 'string') {
    return [runs, run]
  }

  const step = runsStore.details.get(runId.toLowerCase())?.run?.steps
    .find(step => step.id === stepId.toLowerCase())
  return [
    runs,
    {
      ...run,
      to: `/runs/${encodeURIComponent(runId)}`,
    },
    { label: 'Step' },
    {
      label: step?.role ?? stepId,
      technical: !step,
    },
    { label: title },
  ]
})
</script>

<template>
  <UiBreadcrumb
    v-if="crumbs.length"
    class="min-w-0"
  >
    <UiBreadcrumbList>
      <template
        v-for="(crumb, index) in crumbs"
        :key="index"
      >
        <li
          v-if="index > 0"
          aria-hidden="true"
          class="shrink-0"
        >
          <ChevronRight class="size-3.5" />
        </li>
        <UiBreadcrumbItem
          class="min-w-0"
          :class="crumb.technical ? 'font-mono break-all' : 'capitalize'"
        >
          <NuxtLink
            v-if="crumb.to"
            :to="crumb.to"
            class="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-ring"
          >
            {{ crumb.label }}
          </NuxtLink>
          <UiBreadcrumbPage v-else-if="index === crumbs.length - 1">
            {{ crumb.label }}
          </UiBreadcrumbPage>
          <span v-else>{{ crumb.label }}</span>
        </UiBreadcrumbItem>
      </template>
    </UiBreadcrumbList>
  </UiBreadcrumb>
</template>
