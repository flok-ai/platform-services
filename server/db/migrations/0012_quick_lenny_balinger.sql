CREATE TABLE "issues" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"repository_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"title" text,
	"tldr" text,
	"tldr_model" text,
	"tldr_source_hash" text,
	CONSTRAINT "issues_repository_number_unique" UNIQUE("repository_id","number")
);
--> statement-breakpoint
CREATE TABLE "pull_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"repository_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"issue_id" uuid,
	"title" text,
	"tldr" text,
	"tldr_model" text,
	"tldr_source_hash" text,
	"state" text,
	"merged_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"refreshed_at" timestamp with time zone,
	CONSTRAINT "pull_requests_repository_number_unique" UNIQUE("repository_id","number")
);
--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "issue_id" uuid;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "pull_request_id" uuid;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "branch" text;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "assessment" jsonb;--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN "summary" text;--> statement-breakpoint
ALTER TABLE "issues" ADD CONSTRAINT "issues_repository_id_repositories_id_fk" FOREIGN KEY ("repository_id") REFERENCES "public"."repositories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pull_requests" ADD CONSTRAINT "pull_requests_repository_id_repositories_id_fk" FOREIGN KEY ("repository_id") REFERENCES "public"."repositories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pull_requests" ADD CONSTRAINT "pull_requests_issue_id_issues_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issues"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "runs" ADD CONSTRAINT "runs_issue_id_issues_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issues"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "runs" ADD CONSTRAINT "runs_pull_request_id_pull_requests_id_fk" FOREIGN KEY ("pull_request_id") REFERENCES "public"."pull_requests"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
-- Preserve shared identities before removing the legacy columns. Metadata is unknown.
INSERT INTO issues (repository_id, number)
SELECT DISTINCT repository_id, issue_number FROM runs WHERE issue_number IS NOT NULL;
--> statement-breakpoint
UPDATE runs r SET issue_id = i.id FROM issues i
WHERE i.repository_id = r.repository_id AND i.number = r.issue_number;
--> statement-breakpoint
INSERT INTO pull_requests (repository_id, number, issue_id)
SELECT repository_id, substring(pr_url from '/pull/([0-9]+)$')::integer,
  (array_agg(issue_id ORDER BY created_at, id) FILTER (WHERE issue_id IS NOT NULL))[1]
FROM runs WHERE pr_url IS NOT NULL
GROUP BY repository_id, substring(pr_url from '/pull/([0-9]+)$')::integer;
--> statement-breakpoint
UPDATE runs r SET pull_request_id = p.id FROM pull_requests p
WHERE p.repository_id = r.repository_id AND p.number = substring(r.pr_url from '/pull/([0-9]+)$')::integer;
--> statement-breakpoint
ALTER TABLE "runs" DROP COLUMN "issue_number";
--> statement-breakpoint
ALTER TABLE "runs" DROP COLUMN "pr_url";
