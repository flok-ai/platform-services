/**
 * Applies database migrations at startup in production builds.
 * @module
 */
import { migrateDatabase } from '#server/db/migrate'
import { useLogger } from '#server/utils/use-logger'

/**
 * Migrate the configured database at startup in production builds; `/readyz` fails until this
 * completes. Development skips it: `npm run dev` may point at a shared database with a personal
 * role, which would then own the tables (use `npm run db:migrate` locally).
 *
 * Nitro does not await plugins, so a failure is logged as a fatal `db` line and exits the process,
 * and Kubernetes restarts the pod.
 */
export default defineNitroPlugin(() => {
  if (import.meta.dev) {
    return
  }
  migrateDatabase().then(
    () => useLogger('db').info('Database migrations applied'),
    (error) => {
      useLogger('db').fatal({ err: error }, 'Database migrations failed')
      process.exit(1)
    },
  )
})
