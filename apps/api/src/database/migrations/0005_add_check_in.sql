ALTER TABLE "chargers" ADD COLUMN "code_secret" text DEFAULT gen_random_uuid()::text NOT NULL;--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "checked_in_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "check_in_method" text;--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "check_in_failures" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_check_in_method_valid" CHECK ("reservations"."check_in_method" IN ('LOCATION', 'CODE'));--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_checked_in_matches_method" CHECK (("reservations"."checked_in_at" IS NULL) = ("reservations"."check_in_method" IS NULL));