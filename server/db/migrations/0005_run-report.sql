ALTER TABLE "runs" ADD COLUMN "status" text;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "duration_seconds" numeric(10, 1);--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "pr_url" text;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "failures" jsonb;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "reported_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "cause" text;--> statement-breakpoint
ALTER TABLE "runs" ADD CONSTRAINT "runs_status_check" CHECK ("runs"."status" IN ('Succeeded', 'Failed', 'Error'));--> statement-breakpoint
ALTER TABLE "runs" ADD CONSTRAINT "runs_cause_check" CHECK ("runs"."cause" IN ('precondition', 'time-limit', 'unclassified'));