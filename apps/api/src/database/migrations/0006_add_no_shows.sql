ALTER TABLE "reservations" DROP CONSTRAINT "reservations_status_valid";--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "reservations_blocked_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_status_valid" CHECK ("reservations"."status" IN ('ACTIVE', 'CANCELLED', 'NO_SHOW'));