/**
 * Closes the shared database pool when the server shuts down.
 * @module
 */
import { closeDB } from '#server/db/use-db'

/**
 * Release the shared database pool when Nitro shuts down, for example on SIGTERM during a
 * Kubernetes rollout.
 */
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('close', closeDB)
})
