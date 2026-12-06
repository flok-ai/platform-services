import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    'nuxt-auth-utils',
    '@nuxt/fonts',
    'shadcn-nuxt',
    '@pinia/nuxt',
  ],
  devtools: { enabled: true },
  css: ['~/assets/css/tailwind.css'],
  // Private server configuration, set via NUXT_DATABASE_URL,
  // NUXT_ARTIFACT_STORAGE_ACCOUNT_URL, NUXT_ARTIFACT_STORAGE_CONTAINER and NUXT_LOG_LEVEL.
  runtimeConfig: {
    appSecret: '', // NUXT_APP_SECRET seals user sessions.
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
  vite: { plugins: [tailwindcss()] },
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
  shadcn: {
    componentDir: '~/components/ui',
    prefix: 'Ui',
  },
})
