import { READINESS_STATUSES } from '../../enums/readiness-status.ts'
import { z } from 'zod'
import { utcInstantSchema } from './common.schema.ts'

const readinessStatusSchema = z.enum(READINESS_STATUSES)
const readinessCheckSchema = z.strictObject({
  componentType: z.string(),
  status: readinessStatusSchema,
  time: utcInstantSchema,
})

export const readinessReportSchema = z.strictObject({
  status: readinessStatusSchema,
  message: z.string(),
  timestamp: utcInstantSchema,
  uptime: z.number().int().nonnegative().describe('Process uptime in whole seconds.'),
  uptime_human_readable: z.string(),
  checks: z.record(z.string(), z.array(readinessCheckSchema)),
})

export type ReadinessReport = z.infer<typeof readinessReportSchema>
