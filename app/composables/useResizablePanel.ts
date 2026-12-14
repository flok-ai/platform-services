import { useLocalStorage, useWindowSize } from '@vueuse/core'
import type { Ref } from 'vue'
import { clampPanelWidth, PANEL_MIN_WIDTH } from '~/utils/runs'

// How far an arrow key moves the panel edge, in pixels.
const KEY_STEP = 16

/**
 * Let readers resize a right-hand panel by dragging or with the arrow keys, and remember the width in this
 * browser. Zero means the reader has not chosen one, so the panel keeps its default responsive width.
 * @param panel - The panel element, read for its current width when a resize starts.
 * @returns The chosen `width` in pixels (undefined while on the default), whether the reader is `dragging`, and
 * the handlers to attach to the resize handle.
 */
export function useResizablePanel(panel: Readonly<Ref<HTMLElement | null>>) {
  const storedWidth = useLocalStorage('flok:step-panel-width', 0)
  const { width: viewportWidth } = useWindowSize()
  const width = computed(() => storedWidth.value > 0 ? clampPanelWidth(storedWidth.value, viewportWidth.value) : undefined)
  const dragging = ref(false)
  let dragStart = {
    x: 0,
    width: 0,
  }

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

  return {
    width,
    dragging,
    handlers: {
      onPointerdown: startDrag,
      onPointermove: drag,
      onPointerup: endDrag,
      onPointercancel: endDrag,
      onKeydown: resizeWithKeys,
      onDblclick: resetWidth,
    },
  }
}
