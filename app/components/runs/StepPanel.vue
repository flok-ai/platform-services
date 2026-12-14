<script setup lang="ts">
import { X } from '@lucide/vue'
import { useLocalStorage, useWindowSize } from '@vueuse/core'
import type { RunDetail } from '#shared/utils/zod-schemas/run-read.schema'
import { clampPanelWidth, PANEL_MAX_WIDTH, PANEL_MIN_WIDTH, type StepPanelTab } from '~/utils/runs'

// Side panel with one step's overview and transcript. It teleports into the platform layout's
// #side-panel target, beside the page, so opening it pushes the page content aside instead of covering it.
const props = defineProps<{
  runId: string
  step: RunDetail['steps'][number]
  turnCap?: number
  workflowsVersion?: string | null
}>()
defineEmits<{ close: [] }>()

// The page keeps the tab in the URL, so the panel only shows it and reports changes.
const tab = defineModel<StepPanelTab>('tab', { required: true })

// The reader's chosen width is remembered in this browser. Zero means they have not chosen one, so
// the panel keeps its default responsive width.
const storedWidth = useLocalStorage('flok:step-panel-width', 0)
const { width: viewportWidth } = useWindowSize()
const width = computed(() => storedWidth.value > 0 ? clampPanelWidth(storedWidth.value, viewportWidth.value) : undefined)
const panel = useTemplateRef('panel')
const dragging = ref(false)
let dragStart = {
  x: 0,
  width: 0,
}
const KEY_STEP = 16

function startDrag(event: PointerEvent) {
  event.preventDefault()
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  dragStart = {
    x: event.clientX,
    width: panel.value?.offsetWidth ?? PANEL_MIN_WIDTH,
  }
  dragging.value = true
}
// The panel sits on the right, so dragging left widens it.
function drag(event: PointerEvent) {
  if (dragging.value) {
    storedWidth.value = clampPanelWidth(dragStart.width + dragStart.x - event.clientX, viewportWidth.value)
  }
}
function endDrag() {
  dragging.value = false
}
function resizeWithKeys(event: KeyboardEvent) {
  const current = width.value ?? panel.value?.offsetWidth ?? PANEL_MIN_WIDTH
  const change = {
    ArrowLeft: KEY_STEP,
    ArrowRight: -KEY_STEP,
  }[event.key]
  if (change !== undefined) {
    event.preventDefault()
    storedWidth.value = clampPanelWidth(current + change, viewportWidth.value)
  }
}
function resetWidth() {
  storedWidth.value = 0
}
// The transcript loads when its tab opens and is kept while the reader switches tabs.
const {
  transcript, status, retry,
} = useStepTranscript(
  () => props.runId,
  () => props.step.id,
  () => tab.value === 'transcript',
)
</script>

<template>
  <Teleport
    to="#side-panel"
    defer
  >
    <aside
      ref="panel"
      class="sticky top-0 flex h-svh w-96 shrink-0 flex-col border-l bg-card xl:w-md"
      :class="dragging ? 'select-none' : ''"
      :style="width ? { width: `${width}px` } : undefined"
      aria-label="Step details"
    >
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize step panel"
        :aria-valuenow="width"
        :aria-valuemin="PANEL_MIN_WIDTH"
        :aria-valuemax="PANEL_MAX_WIDTH"
        tabindex="0"
        title="Drag to resize, double-click to reset"
        class="absolute inset-y-0 -left-1 z-30 w-2 cursor-col-resize touch-none outline-none after:absolute after:inset-y-0 after:left-[3px] after:w-px hover:after:bg-slate-400 focus-visible:after:bg-slate-500"
        :class="dragging ? 'after:bg-slate-500' : ''"
        @pointerdown="startDrag"
        @pointermove="drag"
        @pointerup="endDrag"
        @pointercancel="endDrag"
        @keydown="resizeWithKeys"
        @dblclick="resetWidth"
      />
      <div class="flex shrink-0 items-start justify-between gap-3 border-b px-6 py-4">
        <div class="min-w-0">
          <h2 class="text-base font-semibold capitalize">
            {{ step.role }} Step
          </h2>
          <p class="mt-0.5 font-mono text-xs wrap-anywhere text-muted-foreground/50">
            {{ step.id }}
          </p>
        </div>
        <UiButton
          variant="ghost"
          size="icon-sm"
          aria-label="Close step details"
          @click="$emit('close')"
        >
          <X class="size-4" />
        </UiButton>
      </div>
      <UiTabs
        v-model="tab"
        class="min-h-0 flex-1 gap-0"
      >
        <UiTabsList class="mx-6 mt-4 w-auto shrink-0 bg-slate-100 dark:bg-slate-800">
          <UiTabsTrigger
            value="overview"
            class="data-[state=active]:bg-white"
          >
            Overview
          </UiTabsTrigger>
          <UiTabsTrigger
            value="transcript"
            class="data-[state=active]:bg-white"
          >
            Transcript
          </UiTabsTrigger>
        </UiTabsList>
        <UiTabsContent
          value="overview"
          class="min-h-0 flex-1 overflow-y-auto"
        >
          <RunsStepDetails
            class="p-6"
            :step="step"
            :turn-cap="turnCap"
          />
        </UiTabsContent>
        <UiTabsContent
          value="transcript"
          class="min-h-0 flex-1 overflow-y-auto"
        >
          <RunsStepTranscriptTab
            :key="step.id"
            :step-id="step.id"
            :status="status"
            :transcript="transcript"
            :workflows-version="workflowsVersion"
            @retry="retry"
          />
        </UiTabsContent>
      </UiTabs>
    </aside>
  </Teleport>
</template>
