<script setup lang="ts">
import type { User } from '#auth-utils'
import { ChevronsUpDown, LogOut } from '@lucide/vue'
import { useSidebar } from '~/components/ui/sidebar'

const props = defineProps<{
  user: User
  signingOut: boolean
  signOutFailed: boolean
}>()
const emit = defineEmits<{ 'sign-out': [] }>()
const { isMobile } = useSidebar()
const name = computed(() => props.user.displayName || props.user.username)
const initials = computed(() => name.value.trim().split(/\s+/).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase())
</script>

<template>
  <UiSidebarMenu>
    <UiSidebarMenuItem>
      <UiDropdownMenu>
        <UiDropdownMenuTrigger as-child>
          <UiSidebarMenuButton
            size="lg"
            :aria-label="`Account menu for ${name}`"
          >
            <UiAvatar class="size-8 rounded-md">
              <UiAvatarImage
                v-if="user.avatarUrl"
                :src="user.avatarUrl"
                alt=""
              />
              <UiAvatarFallback class="rounded-md">
                {{ initials }}
              </UiAvatarFallback>
            </UiAvatar>
            <div class="grid min-w-0 flex-1 leading-tight group-data-[collapsible=icon]:hidden">
              <span class="truncate font-medium">{{ name }}</span>
              <span class="truncate text-xs text-muted-foreground">@{{ user.username }}</span>
            </div>
            <ChevronsUpDown
              class="ml-auto group-data-[collapsible=icon]:hidden"
              aria-hidden="true"
            />
          </UiSidebarMenuButton>
        </UiDropdownMenuTrigger>
        <UiDropdownMenuContent
          :side="isMobile ? 'top' : 'right'"
          align="end"
          :side-offset="4"
        >
          <UiDropdownMenuItem
            :disabled="signingOut"
            @select="emit('sign-out')"
          >
            <LogOut aria-hidden="true" />
            Sign out
          </UiDropdownMenuItem>
        </UiDropdownMenuContent>
      </UiDropdownMenu>
      <p
        v-if="signOutFailed"
        role="alert"
        class="px-2 pt-1 text-xs text-destructive"
      >
        Couldn’t sign out. Try again.
      </p>
    </UiSidebarMenuItem>
  </UiSidebarMenu>
</template>
