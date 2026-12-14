import type { MaybeRefOrGetter } from 'vue'
import { toolCallStartsOpen, transcriptToolCalls, type TranscriptMessage } from '~/utils/transcript'

/**
 * Track which tool calls of a transcript are open. A call starts open when its output is short. Expand all and
 * Collapse all override that for every call, and a call the reader toggles afterwards keeps the reader's choice.
 * @param messages - The viewer's messages, as a value, ref or getter.
 * @returns `isOpen` and `setOpen` for one call by key, `setAll` for every call, and flags telling whether all
 * calls are already open or already closed so the controls can disable themselves. `hasToolCalls` is false for
 * a transcript without any.
 */
export function useToolCallState(messages: MaybeRefOrGetter<readonly TranscriptMessage[]>) {
  const toolCalls = computed(() => transcriptToolCalls(toValue(messages)))
  // Reader choices, replaced wholesale so a key never has to be deleted.
  const overrides = ref<Record<string, boolean>>({})
  const forced = ref<boolean | null>(null)

  const isOpen = (key: string, block: Parameters<typeof toolCallStartsOpen>[0]) =>
    overrides.value[key] ?? forced.value ?? toolCallStartsOpen(block)

  function setOpen(key: string, open: boolean) {
    overrides.value = {
      ...overrides.value,
      [key]: open,
    }
  }
  function setAll(open: boolean) {
    forced.value = open
    overrides.value = {}
  }

  return {
    hasToolCalls: computed(() => toolCalls.value.length > 0),
    isOpen,
    setOpen,
    setAll,
    allOpen: computed(() => toolCalls.value.every(({ key, block }) => isOpen(key, block))),
    allClosed: computed(() => toolCalls.value.every(({ key, block }) => !isOpen(key, block))),
  }
}
