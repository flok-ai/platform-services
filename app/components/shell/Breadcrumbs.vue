<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { useRunsStore } from '~/stores/runs.store'

type Crumb = {
  label: string
  to?: string
  technical?: boolean
  switcher?: boolean
}

const route = useRoute()
const runsStore = useRunsStore()

const crumbs = computed<Crumb[]>(() => {
  const title = route.meta.breadcrumb
  if (typeof title !== 'string') {
    return []
  }
  const {
    projectSlug, runId, stepId,
  } = route.params
  if (typeof projectSlug === 'string') {
    return [
      {
        label: 'Project',
        switcher: true,
      },
      { label: title },
    ]
  }
  if (typeof runId !== 'string') {
    return [{ label: title }]
  }

  const runs: Crumb = {
    label: 'Runs',
    to: '/projects/all/runs',
  }
  const run: Crumb = {
    label: runId,
    technical: true,
  }
  if (typeof stepId !== 'string') {
    return [runs, run]
  }

  const step = runsStore.getRunById(runId.toLowerCase())?.steps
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
          <ProjectsSwitcher v-if="crumb.switcher" />
          <NuxtLink
            v-else-if="crumb.to"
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
