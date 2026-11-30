// Eagerly load and validate prices during startup, including on builds with lazy routes.
import '#server/utils/run/model-prices.utils.ts'

export default defineNitroPlugin(() => {})
