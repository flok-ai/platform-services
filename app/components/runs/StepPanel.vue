<script setup lang="ts">
import { X } from '@lucide/vue'
import type { RunDetail } from '#shared/utils/zod-schemas/run-read.schema'

// Side panel with one step's details. It teleports into the platform layout's #side-panel target,
// beside the page, so opening it pushes the page content aside instead of covering it.
defineProps<{
  runId: string
  projectSlug: string
  repositorySlug: string
  step: RunDetail['steps'][number]
  turnCap?: number
}>()
defineEmits<{ close: [] }>()
</script>

<template>
  <Teleport
    to="#side-panel"
    defer
  >
    <aside
      class="sticky top-0 h-svh w-96 shrink-0 overflow-y-auto border-l bg-card xl:w-md"
      aria-label="Step details"
    >
      <div class="flex items-center justify-between gap-3 border-b px-6 py-4">
        <h2 class="text-base font-semibold capitalize">
          {{ step.role }} Step
        </h2>
        <UiButton
          variant="ghost"
          size="icon-sm"
          aria-label="Close step details"
          @click="$emit('close')"
        >
          <X class="size-4" />
        </UiButton>
      </div>
      <RunsStepDetails
        class="p-6"
        :run-id="runId"
        :project-slug="projectSlug"
        :repository-slug="repositorySlug"
        :step="step"
        :turn-cap="turnCap"
      />
    </aside>
  </Teleport>
</template>
