<script setup lang="ts">
import type { RunDetail } from '#shared/utils/zod-schemas/run-read.schema'
import { formatDuration, formatCostUsd, orderTurnCaps } from '~/utils/runs'
import { formatRelativeTime } from '~/utils/format-relative-time.utils'

const props = defineProps<{ run: RunDetail }>()
const orderedTurnCaps = computed(() => orderTurnCaps(props.run.stepTurnCaps))
const now = useStableNow('run-detail:now')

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
  <div class="space-y-8">
    <div class="space-y-3">
      <h1 class="text-xl font-semibold">
        Workflow Run
      </h1>
      <div class="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <RunsStatusDot
          :status="run.status"
          :class="run.status !== null ? 'font-medium' : ''"
        />
        <RunsStageProgressIndicators
          :steps="run.steps"
          :pr-url="run.prUrl"
        />
        <span class="text-muted-foreground/80 tabular-nums">
          {{ run.durationSeconds === null ? '-' : formatDuration(run.durationSeconds) }}
        </span>
        <span class="text-muted-foreground/80 tabular-nums">{{ formatCostUsd(run.costUsd) }}</span>
        <time
          :datetime="run.createdAt"
          :title="run.createdAt"
          class="text-muted-foreground/80"
        >{{ formatRelativeTime(run.createdAt, now) }}</time>
        <RunsIssueLink
          v-if="run.issueNumber !== null"
          :repository="run.repository"
          :issue-number="run.issueNumber"
        />
        <RunsPullRequestLink
          v-if="run.prUrl"
          :pr-url="run.prUrl"
        />
      </div>
    </div>

    <div class="space-y-3">
      <h2 class="text-lg font-semibold">
        Steps
      </h2>
      <RunsStepList
        v-if="run.steps.length"
        :project-slug="run.projectSlug"
        :repository-slug="run.repositorySlug"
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

    <UiAccordion
      type="single"
      collapsible
    >
      <UiAccordionItem
        value="details"
        class="rounded-lg border bg-card last:border-b"
      >
        <UiAccordionTrigger class="px-4 py-3 font-normal text-muted-foreground hover:no-underline">
          Run details
        </UiAccordionTrigger>
        <UiAccordionContent class="border-t px-4 pt-4 pb-4">
          <dl class="grid grid-cols-[9rem_1fr] gap-x-4 gap-y-2">
            <dt class="text-muted-foreground">
              Run ID
            </dt>
            <dd class="font-mono wrap-anywhere">
              {{ run.id }}
            </dd>
            <dt class="text-muted-foreground">
              Created
            </dt>
            <dd>
              <time :datetime="run.createdAt">{{ dateFormat.format(new Date(run.createdAt)) }}</time>
            </dd>
            <dt class="text-muted-foreground">
              Workflows version
            </dt>
            <dd class="font-mono wrap-anywhere">
              {{ run.workflowsVersion ?? '-' }}
            </dd>
            <dt class="text-muted-foreground">
              Turn caps
            </dt>
            <dd v-if="orderedTurnCaps.length">
              <ul class="flex flex-wrap gap-x-4 gap-y-1">
                <li
                  v-for="[step, cap] in orderedTurnCaps"
                  :key="step"
                  class="wrap-anywhere"
                >
                  {{ step }} {{ cap }}
                </li>
              </ul>
            </dd>
            <dd v-else>
              {{ run.stepTurnCaps === null ? '-' : 'None configured' }}
            </dd>
          </dl>
        </UiAccordionContent>
      </UiAccordionItem>
    </UiAccordion>
  </div>
</template>
