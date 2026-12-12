ALTER TABLE "reservations" ADD COLUMN "remind_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "reminder_sent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "remind_lead_min" integer DEFAULT 60;--> statement-breakpoint
CREATE INDEX "reservations_reminder_due_idx" ON "reservations" USING btree ("remind_at") WHERE "reservations"."status" = 'ACTIVE' AND "reservations"."remind_at" IS NOT NULL AND "reservations"."reminder_sent_at" IS NULL;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_remind_lead_min_valid" CHECK ("users"."remind_lead_min" IN (30, 60, 120, 1440));