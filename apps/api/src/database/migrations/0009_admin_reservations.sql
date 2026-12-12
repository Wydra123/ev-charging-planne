ALTER TABLE "reservations" DROP CONSTRAINT "reservations_check_in_method_valid";--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "cancelled_by" text;--> statement-breakpoint
-- Added by hand: every reservation cancelled so far was cancelled by its client (D-206).
UPDATE "reservations" SET "cancelled_by" = 'USER' WHERE "status" = 'CANCELLED';--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_cancelled_by_valid" CHECK ("reservations"."cancelled_by" IN ('USER', 'ADMIN'));--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_check_in_method_valid" CHECK ("reservations"."check_in_method" IN ('LOCATION', 'CODE', 'ADMIN'));