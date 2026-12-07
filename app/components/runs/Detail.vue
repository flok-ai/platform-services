<script setup lang="ts">
import type { RunDetail } from '#shared/utils/zod-schemas/run-read.schema'
import { ArrowUpRight } from '@lucide/vue'
import { formatCost, formatDuration } from '~/utils/runs'

defineProps<{ run: RunDetail }>()

const dateFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZoneName: 'short',
  hourCycle: 'h23',
})
</script>

<template>
  <div class="space-y-6">
    <div class="space-y-3">
      <div class="flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <h1 class="text-xl font-semibold wrap-anywhere sm:text-2xl">
          {{ run.repository ?? 'Run details' }}
        </h1>
        <div class="flex flex-wrap gap-x-3 gap-y-1 text-sm">
          <a
            v-if="run.repository && run.issueNumber !== null"
            :href="`https://github.com/${run.repository}/issues/${run.issueNumber}`"
            class="inline-flex items-center gap-1 text-primary underline underline-offset-2"
          >
            Issue #{{ run.issueNumber }}
            <ArrowUpRight
              class="size-3.5"
              aria-hidden="true"
            />
          </a>
          <a
            v-if="run.prUrl"
            :href="run.prUrl"
            class="inline-flex items-center gap-1 text-primary underline underline-offset-2"
          >
            PR #{{ run.prUrl.split('/').at(-1) }}
            <ArrowUpRight
              class="size-3.5"
              aria-hidden="true"
            />
          </a>
        </div>
      </div>
      <p class="font-mono text-xs break-all text-muted-foreground">
        {{ run.id }}
      </p>
    </div>

    <dl class="grid grid-cols-2 gap-4 rounded-md border bg-card p-4 text-sm sm:grid-cols-4">
      <div class="space-y-1">
        <dt class="text-muted-foreground">
          Outcome
        </dt>
        <dd>
          <UiBadge :variant="run.status === null ? 'outline' : run.status === 'Succeeded' ? 'secondary' : 'destructive'">
            {{ run.status ?? 'Not reported' }}
          </UiBadge>
        </dd>
      </div>
      <div class="space-y-1">
        <dt class="text-muted-foreground">
          Duration
        </dt>
        <dd class="font-medium tabular-nums">
          {{ run.durationSeconds === null ? '—' : formatDuration(run.durationSeconds) }}
        </dd>
      </div>
      <div class="space-y-1">
        <dt class="text-muted-foreground">
          Cost (USD)
        </dt>
        <dd class="font-medium tabular-nums">
          {{ formatCost(run.costUsd) }}
        </dd>
      </div>
      <div class="space-y-1">
        <dt class="text-muted-foreground">
          Created
        </dt>
        <dd class="font-medium">
          <time :datetime="run.createdAt">{{ dateFormat.format(new Date(run.createdAt)) }}</time>
        </dd>
      </div>
    </dl>

    <div class="space-y-3">
      <h2 class="text-lg font-semibold">
        Steps
      </h2>
      <RunsStepsTable
        v-if="run.steps.length"
        :run-id="run.id"
        :steps="run.steps"
      />
      <p
        v-else
        class="text-sm text-muted-foreground"
      >
        No steps recorded yet.
      </p>
    </div>
  </div>
</template>
