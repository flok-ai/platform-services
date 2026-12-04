// The login page (including its unauthorized view) is the only public page.
export default defineNuxtRouteMiddleware((to) => {
  if (to.name === 'login') {
    return
  }
  const { loggedIn } = useUserSession()
  if (!loggedIn.value || useRequestHeaders(['authorization']).authorization !== undefined) {
    return navigateTo('/login')
  }
})
