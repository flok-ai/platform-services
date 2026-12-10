<script setup lang="ts">
import type { Project } from '#shared/utils/zod-schemas/project-read.schema'

defineProps<{ projects: Project[] }>()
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
      </header>
      <ul
        v-if="project.repositories.length"
        class="divide-y"
      >
        <li
          v-for="repository in project.repositories"
          :key="repository.id"
          class="px-4 py-3"
        >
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
