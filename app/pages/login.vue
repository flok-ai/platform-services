<script setup lang="ts">
definePageMeta({ alias: '/login/unauthorized' })
const route = useRoute()
</script>

<template>
  <main>
    <h1>Sign in to view runs</h1>
    <p v-if="route.path === '/login/unauthorized'">
      This GitHub account does not have access to runs.
    </p>
    <p v-else-if="route.query.error === 'github'">
      GitHub sign-in failed. Try again.
    </p>
    <a href="/api/auth/github">Sign in with GitHub</a>
  </main>
</template>
