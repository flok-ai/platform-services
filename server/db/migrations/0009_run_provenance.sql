ALTER TABLE "runs" ADD COLUMN "workflows_version" text;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "step_turn_caps" jsonb;--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN "agent_image" text;--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN "agent_image_id" text;