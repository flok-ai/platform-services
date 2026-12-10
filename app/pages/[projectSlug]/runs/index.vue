<script setup lang="ts">
definePageMeta({
  layout: 'platform',
  breadcrumb: 'Runs',
})
useHead({ title: 'Runs | Flok' })
useResponseHeader('Cache-Control').value = 'no-store'

const { props, retry } = await useRunsView()
</script>

<template>
  <RunsView
    v-bind="props"
    @retry="retry"
  />
</template>
