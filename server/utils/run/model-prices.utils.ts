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
  const cacheWrite = usage.cacheWriteInputTokens ?? 0
  // Goose v1.48.0 Usage defines both cache counts as subsets of total input.
  // https://github.com/block/goose/blob/v1.48.0/crates/goose-provider-types/src/conversation/token_usage.rs#L82-L94
  const standardInput = Math.max(0, (usage.inputTokens ?? 0) - cacheRead - cacheWrite)
  const microUsd = standardInput * price.input
    + (usage.outputTokens ?? 0) * price.output
    + cacheRead * price.cacheRead
    + cacheWrite * price.cacheWrite
  return String(microUsd / 1_000_000)
}
