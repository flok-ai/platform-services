<script setup lang="ts">
const route = useRoute()
const { user, clear } = useUserSession()
const signingOut = ref(false)
const signOutFailed = ref(false)

async function signOut() {
  signingOut.value = true
  signOutFailed.value = false
  try {
    await clear()
    await navigateTo('/login', { replace: true })
  } catch {
    signOutFailed.value = true
  } finally {
    signingOut.value = false
  }
}
</script>

<template>
  <UiSidebarProvider>
    <ShellSidebar>
      <template #account>
        <ShellAccountMenu
          v-if="user"
          :user="user"
          :signing-out="signingOut"
          :sign-out-failed="signOutFailed"
          @sign-out="signOut"
        />
      </template>
    </ShellSidebar>

    <UiSidebarInset class="min-w-0">
      <header class="flex h-14 shrink-0 items-center gap-3 px-4">
        <UiSidebarTrigger />
        <template v-if="typeof route.meta.breadcrumb === 'string'">
          <UiSeparator
            orientation="vertical"
            class="data-[orientation=vertical]:h-4"
          />
          <UiBreadcrumb>
            <UiBreadcrumbList>
              <UiBreadcrumbItem>
                <UiBreadcrumbPage>{{ route.meta.breadcrumb }}</UiBreadcrumbPage>
              </UiBreadcrumbItem>
            </UiBreadcrumbList>
          </UiBreadcrumb>
        </template>
      </header>
      <slot />
    </UiSidebarInset>
  </UiSidebarProvider>
</template>
