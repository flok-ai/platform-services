/**
 * Loads and validates the model price table at startup.
 * @module
 */
import '#server/utils/run/model-prices.utils.ts'

/**
 * Load and validate model prices eagerly during startup, including on builds with lazy routes,
 * so an invalid price table fails at boot instead of on the first step report.
 */
export default defineNitroPlugin(() => {})
