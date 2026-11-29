ALTER TABLE "steps" DROP CONSTRAINT "steps_role_check";--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "workflow_uid" uuid;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "workflow_type" text;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "repository" text;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "issue_number" integer;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "step_models" jsonb;--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN "node_id" text;--> statement-breakpoint
CREATE UNIQUE INDEX "steps_one_planner_per_run" ON "steps" USING btree ("run_id") WHERE "steps"."role" = 'planner' AND "steps"."node_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "runs" ADD CONSTRAINT "runs_workflow_uid_unique" UNIQUE("workflow_uid");--> statement-breakpoint
ALTER TABLE "steps" ADD CONSTRAINT "steps_run_node_unique" UNIQUE("run_id","node_id");--> statement-breakpoint
ALTER TABLE "steps" ADD CONSTRAINT "steps_role_check" CHECK ("steps"."role" IN ('planner', 'coder', 'reviewer'));