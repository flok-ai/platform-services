/**
 * Startup validation and report-time pricing for models served through the gateway.
 * @module
 */
import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
import { z } from 'zod'
import type { StepReportRequest } from '../../../shared/utils/zod-schemas/step-report.schema.ts'

const rate = z.number().nonnegative()
const priceTableSchema = z.strictObject({
  models: z.record(z.string().min(1), z.strictObject({
    checked: z.iso.date(),
    source: z.url({ protocol: /^https$/ }),
    input: rate,
    output: rate,
    cacheRead: rate,
    cacheWrite: rate,
  })),
})

// Load and validate the price table once when the process starts.
const modelPrices = priceTableSchema.parse(parse(readFileSync('server/config/model-prices.yaml', 'utf8'))).models

/**
 * Compute the unrounded USD estimate. PostgreSQL rounds it when saving the report.
 * @param model - Exact model ID from the live pod.
 * @param usage - Goose session usage, or null if the export failed.
 * @returns USD estimate, or null when the model or usage is unavailable.
 */
export function estimateStepCost(model: string | null, usage: StepReportRequest['usage']): string | null {
  if (!model || !usage || !Object.hasOwn(modelPrices, model)) {
    return null
  }
  const price = modelPrices[model]!
  const cacheRead = usage.cacheReadInputTokens ?? 0
  // Goose v1.48.0 uses engine "openai" for every model in vercel_ai_gateway.json.
  // Its formats/openai.rs get_usage copies prompt_tokens, including cache reads.
  const standardInput = Math.max(0, (usage.inputTokens ?? 0) - cacheRead)
  const microUsd = standardInput * price.input
    + (usage.outputTokens ?? 0) * price.output
    + cacheRead * price.cacheRead
    + (usage.cacheWriteInputTokens ?? 0) * price.cacheWrite
  return String(microUsd / 1_000_000)
}
