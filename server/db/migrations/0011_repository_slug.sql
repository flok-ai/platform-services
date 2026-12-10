ALTER TABLE "repositories" ADD COLUMN "slug" text;--> statement-breakpoint
-- Lowercase words joined by hyphens, from the full name ('flok-ai/infrastructure' becomes 'flok-ai-infrastructure').
-- Dots and underscores, which GitHub names allow, also become hyphens.
UPDATE "repositories" SET "slug" = trim(both '-' from lower(regexp_replace("full_name", '[^a-zA-Z0-9]+', '-', 'g')));--> statement-breakpoint
-- Refuse the migration if a name yields no slug or two names yield the same slug.
ALTER TABLE "repositories" ALTER COLUMN "slug" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "repositories" ADD CONSTRAINT "repositories_slug_unique" UNIQUE("slug");--> statement-breakpoint
ALTER TABLE "repositories" ADD CONSTRAINT "repositories_slug_check" CHECK ("repositories"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND "repositories"."slug" <> 'all');
