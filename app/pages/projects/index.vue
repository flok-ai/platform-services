<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useProjectsStore } from '~/stores/projects.store'

definePageMeta({
  layout: 'platform',
  breadcrumb: 'Projects',
})
useHead({ title: 'Projects | Flok' })
useResponseHeader('Cache-Control').value = 'no-store'

const projectsStore = useProjectsStore()
const {
  allProjects, isLoading, hasError,
} = storeToRefs(projectsStore)

await callOnce('projects:list', projectsStore.fetchProjects, { mode: 'navigation' })
</script>

<template>
  <section class="flex flex-col gap-4 px-4 pb-6 sm:px-6">
    <h1 class="text-xl font-semibold">
      Projects
    </h1>

    <div
      v-if="hasError"
      class="flex items-center gap-3"
    >
      <p
        role="alert"
        class="text-sm text-destructive"
      >
        Couldn’t load projects.
      </p>
      <UiButton
        variant="outline"
        size="sm"
        @click="projectsStore.fetchProjects()"
      >
        Retry
      </UiButton>
    </div>
    <p
      v-if="isLoading && !allProjects"
      role="status"
      class="text-sm text-muted-foreground"
    >
      Loading projects…
    </p>
    <ProjectsList
      v-if="allProjects?.length"
      :projects="allProjects"
    />
    <p
      v-else-if="allProjects && !hasError"
      class="text-sm text-muted-foreground"
    >
      No projects recorded yet.
    </p>
  </section>
</template>
