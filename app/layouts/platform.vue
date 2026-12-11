<script setup lang="ts">
const { user, clear } = useUserSession()
const route = useRoute()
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

    <UiSidebarInset class="min-w-0 flex-row">
      <div class="flex min-w-0 flex-1 flex-col">
        <div :class="route.meta.stickyHeader ? 'sticky top-0 z-20 border-b bg-background' : ''">
          <header :class="['flex min-h-14 shrink-0 items-center gap-3 px-4 py-2', route.meta.stickyHeader ? '' : 'mb-2']">
            <UiSidebarTrigger />
            <UiSeparator
              orientation="vertical"
              class="data-[orientation=vertical]:h-4"
            />
            <ShellBreadcrumbs />
          </header>
          <div
            id="page-header"
            class="contents"
          />
        </div>
        <slot />
      </div>
      <div
        id="side-panel"
        class="contents"
      />
    </UiSidebarInset>
  </UiSidebarProvider>
</template>
