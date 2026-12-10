ALTER TABLE "projects" ADD COLUMN "slug" text;--> statement-breakpoint
-- Lowercase words joined by hyphens, from the project name ('AKS Architect' becomes 'aks-architect').
UPDATE "projects" SET "slug" = trim(both '-' from lower(regexp_replace("name", '[^a-zA-Z0-9]+', '-', 'g')));--> statement-breakpoint
-- Refuse the migration if a name yields no slug or two names yield the same slug.
ALTER TABLE "projects" ALTER COLUMN "slug" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_slug_unique" UNIQUE("slug");--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_slug_check" CHECK ("projects"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND "projects"."slug" <> 'all');
