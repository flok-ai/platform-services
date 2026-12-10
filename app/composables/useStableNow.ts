/**
 * The current time as shared state, for relative times that must render the same on the server and
 * the client. It is refreshed once mounted so a revisited page does not show times from the first visit.
 * @param key - State key; use one per screen so screens do not share a stale value.
 * @returns A ref holding the time in milliseconds.
 */
export function useStableNow(key: string) {
  const now = useState(key, () => Date.now())
  onMounted(() => {
    now.value = Date.now()
  })
  return now
}
