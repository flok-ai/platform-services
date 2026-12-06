<script setup lang="ts">
import githubMark from '@iconify-icons/octicon/mark-github'
import { Icon } from '@iconify/vue/offline'

definePageMeta({ alias: '/login/unauthorized' })
useHead({ title: 'Platform Login | Flok' })

const route = useRoute()
</script>

<template>
  <main class="flex min-h-svh flex-col items-center justify-center bg-muted p-6 md:p-10">
    <div class="flex w-full max-w-sm flex-col gap-6">
      <BrandWordmark class="self-center" />
      <UiCard class="shadow-none">
        <UiCardHeader class="text-center">
          <h1 class="mt-2 mb-3 text-xl leading-none font-semibold">
            Platform Login
          </h1>
        </UiCardHeader>
        <UiCardContent class="flex flex-col gap-4">
          <p
            v-if="route.path === '/login/unauthorized'"
            role="alert"
            class="text-sm text-destructive"
          >
            This GitHub account does not have access to runs.
          </p>
          <p
            v-else-if="route.query.error === 'github'"
            role="alert"
            class="text-sm text-destructive"
          >
            GitHub sign-in failed. Try again.
          </p>
          <UiButton
            as="a"
            href="/api/auth/github"
            size="lg"
            class="w-full"
          >
            <Icon
              :icon="githubMark"
              aria-hidden="true"
            />
            Sign in with GitHub
          </UiButton>
          <p class="my-2 text-center text-sm text-muted-foreground">
            Flok is in closed alpha.<br>
            Learn more at
            <a
              href="https://flok-ai.com/"
              class="underline"
            >flok-ai.com</a>
          </p>
        </UiCardContent>
      </UiCard>
    </div>
  </main>
</template>
