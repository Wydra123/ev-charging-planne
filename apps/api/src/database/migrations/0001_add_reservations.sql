-- Added by hand (D-22): btree_gist lets a GiST index compare uuid with "=" in the EXCLUDE below.
CREATE EXTENSION IF NOT EXISTS btree_gist;--> statement-breakpoint
CREATE TABLE "reservations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"charger_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"start_at" timestamp with time zone NOT NULL,
	"end_at" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'ACTIVE' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"cancelled_at" timestamp with time zone,
	CONSTRAINT "reservations_end_after_start" CHECK ("reservations"."end_at" > "reservations"."start_at"),
	CONSTRAINT "reservations_status_valid" CHECK ("reservations"."status" IN ('ACTIVE', 'CANCELLED')),
	CONSTRAINT "reservations_cancelled_at_matches_status" CHECK (("reservations"."status" = 'CANCELLED') = ("reservations"."cancelled_at" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_charger_id_chargers_id_fk" FOREIGN KEY ("charger_id") REFERENCES "public"."chargers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "reservations_client_id_idx" ON "reservations" USING btree ("client_id");--> statement-breakpoint
-- Added by hand (D-22, Drizzle cannot express EXCLUDE): no two ACTIVE reservations of the same
-- charger may overlap. Ranges are half-open '[)', so 10:00-12:00 and 12:00-14:00 do not collide
-- (D-20). Being a constraint, it also holds for concurrent requests; a violation is error 23P01.
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_no_overlap" EXCLUDE USING gist ("charger_id" WITH =, tstzrange("start_at", "end_at", '[)') WITH &&) WHERE ("status" = 'ACTIVE');
