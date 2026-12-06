<script setup lang="ts">
definePageMeta({
  layout: 'platform',
  breadcrumb: 'Run',
})
useHead({ title: 'Run | Flok' })

const route = useRoute()
</script>

<template>
  <section class="space-y-3 px-4 pb-6 sm:px-6">
    <h1 class="text-xl font-semibold">
      Run
    </h1>
    <p class="font-mono text-sm break-all">
      {{ route.params.runId }}
    </p>
    <NuxtLink
      to="/runs"
      class="text-sm underline"
    >Back to runs</NuxtLink>
  </section>
</template>
