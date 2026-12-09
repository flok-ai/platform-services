CREATE TABLE "projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "projects_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "repositories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"github_repo_id" bigint NOT NULL,
	"full_name" text NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "repositories_github_repo_id_unique" UNIQUE("github_repo_id")
);
--> statement-breakpoint
ALTER TABLE "repositories" ADD CONSTRAINT "repositories_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "repositories_full_name_lower_unique" ON "repositories" USING btree (lower("full_name"));--> statement-breakpoint
CREATE INDEX "repositories_project_id_idx" ON "repositories" USING btree ("project_id");--> statement-breakpoint
INSERT INTO "projects" ("name") VALUES ('Flok'), ('AKS Architect');
--> statement-breakpoint
INSERT INTO "repositories" ("project_id", "github_repo_id", "full_name")
SELECT p."id", seed.github_repo_id, seed.full_name
FROM (VALUES
  ('Flok', 1429349598, 'flok-ai/infrastructure'),
  ('Flok', 1480583052, 'julie-ng/flok-eval-target'),
  ('AKS Architect', 1177240730, 'julie-ng/aks-architect-ai')
) AS seed(project_name, github_repo_id, full_name)
JOIN "projects" p ON p."name" = seed.project_name;
--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "repository_id" uuid;
--> statement-breakpoint
UPDATE "runs" r SET "repository_id" = repo."id"
FROM "repositories" repo WHERE lower(r."repository") = lower(repo."full_name");
--> statement-breakpoint
-- Refuse the migration if any historical run still lacks a repository mapping.
ALTER TABLE "runs" ALTER COLUMN "repository_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "runs" ADD CONSTRAINT "runs_repository_id_repositories_id_fk" FOREIGN KEY ("repository_id") REFERENCES "public"."repositories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "runs_repository_id_idx" ON "runs" USING btree ("repository_id");--> statement-breakpoint
ALTER TABLE "runs" DROP COLUMN "repository";
