<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { useRunsStore } from '~/stores/runs.store'
import { parseStepRoute } from '~/utils/runs'

type Crumb = {
  label: string
  to?: string
  technical?: boolean
  title?: string
  switcher?: 'project' | 'repository'
}

const route = useRoute()
const runsStore = useRunsStore()

const crumbs = computed<Crumb[]>(() => {
  const title = route.meta.breadcrumb
  if (typeof title !== 'string') {
    return []
  }
  const {
    projectSlug, repoSlug, runId,
  } = route.params
  // An open step panel is part of the run page's URL, after the run ID.
  const stepId = parseStepRoute(route.params.panel)?.stepId
  const projectLevel = typeof projectSlug === 'string'
  // Run pages are /runs and every route under a project slug.
  if (!projectLevel && route.path !== '/runs') {
    return [{ label: title }]
  }

  const scope: Crumb[] = [
    {
      label: 'Project',
      switcher: 'project',
    },
  ]
  if (projectLevel) {
    scope.push({
      label: 'Repository',
      switcher: 'repository',
    })
  }
  if (typeof runId !== 'string') {
    return [...scope, { label: title }]
  }

  const base = projectLevel && typeof repoSlug === 'string' ? `/${projectSlug}/${repoSlug}` : ''
  const run: Crumb = {
    label: `${runId.split('-')[0]}…`,
    title: runId,
    technical: true,
  }
  const runs: Crumb = {
    label: 'Runs',
    to: `${base}/runs`,
  }
  if (stepId === undefined) {
    return [
      ...scope,
      runs,
      run,
    ]
  }

  const step = runsStore.getRunById(runId.toLowerCase())?.steps
    .find(step => step.id === stepId)
  return [
    ...scope,
    runs,
    {
      ...run,
      to: `${base}/runs/${encodeURIComponent(runId)}`,
    },
    {
      label: step?.role ?? stepId,
      technical: !step,
    },
  ]
})
</script>

<template>
  <UiBreadcrumb
    v-if="crumbs.length"
    class="min-w-0"
  >
    <UiBreadcrumbList class="gap-1.5 sm:gap-2">
      <template
        v-for="(crumb, index) in crumbs"
        :key="index"
      >
        <li
          v-if="index > 0"
          aria-hidden="true"
          class="shrink-0 text-muted-foreground/50"
        >
          <ChevronRight class="size-3" />
        </li>
        <UiBreadcrumbItem
          class="min-w-0"
          :class="crumb.technical ? 'font-mono break-all' : 'capitalize'"
        >
          <ProjectsSwitcher v-if="crumb.switcher === 'project'" />
          <RepositoriesSwitcher v-else-if="crumb.switcher === 'repository'" />
          <NuxtLink
            v-else-if="crumb.to"
            :to="crumb.to"
            :title="crumb.title"
            class="rounded-sm text-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
          >
            {{ crumb.label }}
          </NuxtLink>
          <UiBreadcrumbPage
            v-else-if="index === crumbs.length - 1"
            :title="crumb.title"
            class="text-muted-foreground"
          >
            {{ crumb.label }}
          </UiBreadcrumbPage>
          <span
            v-else
            class="text-muted-foreground"
          >{{ crumb.label }}</span>
        </UiBreadcrumbItem>
      </template>
    </UiBreadcrumbList>
  </UiBreadcrumb>
</template>
