-- Added by hand (D-144): reservations of the anonymous X-Client-Id have no account to belong to,
-- and the NOT NULL user_id below cannot be added while rows exist. Deleting them is allowed only
-- because no deployment holds real reservations yet; otherwise this would need two releases.
DELETE FROM "reservations";--> statement-breakpoint
DROP INDEX "reservations_client_id_idx";--> statement-breakpoint
ALTER TABLE "reservations" DROP COLUMN "client_id";--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "user_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "reservations_user_id_idx" ON "reservations" USING btree ("user_id");