ALTER TABLE "runs" DROP CONSTRAINT "runs_cause_check";--> statement-breakpoint
ALTER TABLE "steps" DROP CONSTRAINT "steps_cause_check";--> statement-breakpoint
UPDATE "runs" SET "cause" = CASE "cause"
  WHEN 'precondition' THEN 'precondition_failed'
  WHEN 'time-limit' THEN 'timed_out'
END WHERE "cause" IN ('precondition', 'time-limit');
--> statement-breakpoint
UPDATE "steps" SET "cause" = CASE "cause"
  WHEN 'precondition' THEN 'precondition_failed'
  WHEN 'time-limit' THEN 'timed_out'
END WHERE "cause" IN ('precondition', 'time-limit');
--> statement-breakpoint
ALTER TABLE "runs" ADD CONSTRAINT "runs_cause_check" CHECK ("runs"."cause" IN ('precondition_failed', 'timed_out', 'credits_exhausted', 'auth_failed', 'turn_limit_reached', 'context_exceeded', 'unclassified'));--> statement-breakpoint
ALTER TABLE "steps" ADD CONSTRAINT "steps_cause_check" CHECK ("steps"."cause" IN ('precondition_failed', 'timed_out', 'credits_exhausted', 'auth_failed', 'turn_limit_reached', 'context_exceeded', 'unclassified'));