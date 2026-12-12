CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"source" text NOT NULL,
	"action" text NOT NULL,
	"ok" boolean NOT NULL,
	"actor" text,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	CONSTRAINT "audit_log_source_valid" CHECK ("audit_log"."source" IN ('API', 'DB', 'AUTH', 'MAIL', 'CRON', 'ADMIN'))
);
--> statement-breakpoint
CREATE INDEX "audit_log_at_idx" ON "audit_log" USING btree ("at" DESC NULLS LAST);