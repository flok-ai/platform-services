ALTER TABLE "runs" ADD COLUMN "cost_usd" numeric(12, 6) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN "model" text;--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN "started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN "finished_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN "reported_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN "exit_code" integer;--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN "cause" text;--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN "input_tokens" integer;--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN "output_tokens" integer;--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN "cache_read_input_tokens" integer;--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN "cache_write_input_tokens" integer;--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN "cost_usd" numeric(12, 6);--> statement-breakpoint
ALTER TABLE "steps" ADD CONSTRAINT "steps_cause_check" CHECK ("steps"."cause" IN ('precondition', 'time-limit', 'unclassified'));