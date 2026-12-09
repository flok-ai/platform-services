<script setup lang="ts">
import type { RunDetail } from '#shared/utils/zod-schemas/run-read.schema'
import { formatCost, formatDuration } from '~/utils/runs'

defineProps<{
  runId: string
  steps: RunDetail['steps']
}>()

const tokenFormat = new Intl.NumberFormat('en-US')
const causeLabels = {
  precondition_failed: 'Precondition failed',
  timed_out: 'Timed out',
  credits_exhausted: 'Credits exhausted',
  auth_failed: 'Authentication failed',
  turn_limit_reached: 'Turn limit reached',
  context_exceeded: 'Context limit exceeded',
  unclassified: 'Unclassified',
}
const roleTints = {
  planner: 'bg-[#bd9af5]',
  coder: 'bg-[#57d9c6]',
  reviewer: 'bg-[#ef9dcd]',
}
</script>

<template>
  <div class="min-w-0 rounded-md border bg-card">
    <UiTable aria-label="Run steps">
      <UiTableHeader>
        <UiTableRow>
          <UiTableHead scope="col">
            Step
          </UiTableHead>
          <UiTableHead scope="col">
            Model
          </UiTableHead>
          <UiTableHead scope="col">
            Outcome
          </UiTableHead>
          <UiTableHead
            scope="col"
            class="text-right"
          >
            Duration
          </UiTableHead>
          <UiTableHead scope="col">
            Tokens
          </UiTableHead>
          <UiTableHead
            scope="col"
            class="text-right"
          >
            Cost (USD)
          </UiTableHead>
          <UiTableHead scope="col">
            Transcript
          </UiTableHead>
        </UiTableRow>
      </UiTableHeader>
      <UiTableBody>
        <UiTableRow
          v-for="step in steps"
          :key="step.id"
        >
          <th
            scope="row"
            class="p-2 text-left font-medium capitalize"
          >
            <span class="inline-flex items-center gap-2">
              <span
                class="size-2 rounded-full"
                :class="roleTints[step.role]"
                aria-hidden="true"
              />
              {{ step.role }}
            </span>
          </th>
          <UiTableCell class="max-w-56 wrap-anywhere whitespace-normal">
            {{ step.model ?? '—' }}
          </UiTableCell>
          <UiTableCell>
            <UiBadge :variant="step.status === null ? 'outline' : step.status === 'Succeeded' ? 'secondary' : 'destructive'">
              {{ step.status ?? 'Not reported' }}
            </UiBadge>
            <p
              v-if="step.cause"
              class="mt-1 text-xs text-muted-foreground"
            >
              {{ causeLabels[step.cause] }}<template v-if="step.exitCode !== null">
                · Exit {{ step.exitCode }}
              </template>
            </p>
          </UiTableCell>
          <UiTableCell class="text-right tabular-nums">
            {{ step.durationSeconds === null ? '—' : formatDuration(step.durationSeconds) }}
          </UiTableCell>
          <UiTableCell>
            <dl class="grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5 text-xs">
              <dt class="text-muted-foreground">
                Input
              </dt>
              <dd class="text-right tabular-nums">
                {{ step.inputTokens === null ? '—' : tokenFormat.format(step.inputTokens) }}
              </dd>
              <dt class="text-muted-foreground">
                Output
              </dt>
              <dd class="text-right tabular-nums">
                {{ step.outputTokens === null ? '—' : tokenFormat.format(step.outputTokens) }}
              </dd>
              <dt class="text-muted-foreground">
                Cache read
              </dt>
              <dd class="text-right tabular-nums">
                {{ step.cacheReadInputTokens === null ? '—' : tokenFormat.format(step.cacheReadInputTokens) }}
              </dd>
              <dt class="text-muted-foreground">
                Cache write
              </dt>
              <dd class="text-right tabular-nums">
                {{ step.cacheWriteInputTokens === null ? '—' : tokenFormat.format(step.cacheWriteInputTokens) }}
              </dd>
            </dl>
          </UiTableCell>
          <UiTableCell class="text-right tabular-nums">
            {{ step.costUsd === null ? '—' : formatCost(step.costUsd) }}
          </UiTableCell>
          <UiTableCell>
            <NuxtLink
              :to="`/runs/${runId}/steps/${step.id}/transcript`"
              :aria-label="`View transcript for ${step.role}`"
              class="text-primary underline underline-offset-2"
            >
              View transcript
            </NuxtLink>
          </UiTableCell>
        </UiTableRow>
      </UiTableBody>
    </UiTable>
  </div>
</template>
