import { fileURLToPath } from 'node:url'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@nuxt/eslint', 'nuxt-auth-utils'],
  devtools: { enabled: true },
  // Private server configuration, set via NUXT_DATABASE_URL,
  // NUXT_ARTIFACT_STORAGE_ACCOUNT_URL, NUXT_ARTIFACT_STORAGE_CONTAINER and NUXT_LOG_LEVEL.
  runtimeConfig: {
    appSecret: '', // NUXT_APP_SECRET seals viewer sessions.
    databaseUrl: '',
    databaseEntraAuth: false,
    artifactStorageAccountUrl: '',
    artifactStorageContainer: 'artifacts',
    // Largest upload report accepted for a `plan` artifact, in bytes.
    artifactMaxBytesPlan: 1000000,
    // Largest upload report accepted for a `transcript` artifact, in bytes.
    artifactMaxBytesTranscript: 10000000,
    logLevel: 'info',
    public: {
      // NUXT_PUBLIC_ENVIRONMENT. Not a secret: public values reach the client.
      environment: '',
    },
  },
  compatibilityDate: '2025-07-15',
  hooks: {
    // Log unexpected request errors as JSON before Nuxt's own error handler runs.
    'nitro:config'(config) {
      const handlers = [config.errorHandler ?? []].flat()
      config.errorHandler = [fileURLToPath(new URL('./server/error-handler.ts', import.meta.url)), ...handlers]
    },
  },
  eslint: {
    config: {
      stylistic: {
        semi: false,
        quotes: 'single',
        commaDangle: 'always-multiline',
      },
    },
  },
})
