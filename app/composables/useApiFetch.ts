type ApiFetchOptions = {
  retry?: number
  signal?: AbortSignal
}

/**
 * Fetch from the platform API as the signed-in user.
 *
 * Wraps `useRequestFetch()`, so cookies are forwarded during SSR, and adds one
 * rule: a 401 in the browser means the session has expired or is invalid, so it
 * clears the session and redirects to the sign-in page. The request still
 * rejects, and callers keep their own error handling for everything else.
 *
 * IMPORTANT: Only 401 redirects. 403 means authenticated but not permitted, and
 * signing in again cannot fix it. No route returns 403 to a signed-in user today
 * because there is no authorization beyond the seeded user list checked at
 * sign-in. Revisit when authorization exists: a 403 needs a permissions message
 * in the UI, not a redirect.
 * @returns A fetch function for `/api/...` URLs.
 */
export function useApiFetch() {
  const requestFetch = useRequestFetch()
  const { clear } = useUserSession()
  // Parallel requests can fail together; redirect once.
  const redirecting = useState('api-fetch:redirecting', () => false)

  async function onResponseError({ response }: { response: { status: number } }) {
    if (response.status !== 401 || !import.meta.client || redirecting.value) {
      return
    }
    redirecting.value = true
    try {
      await clear()
    } finally {
      await navigateTo('/login', { replace: true })
      redirecting.value = false
    }
  }

  return <T>(url: string, options: ApiFetchOptions = {}) => requestFetch<T>(url, {
    ...options,
    onResponseError,
  })
}
