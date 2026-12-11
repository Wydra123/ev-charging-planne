CREATE TABLE "chargers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"city" text NOT NULL,
	"address" text NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"power_kw" double precision NOT NULL,
	CONSTRAINT "chargers_code_unique" UNIQUE("code"),
	CONSTRAINT "chargers_lat_range" CHECK ("chargers"."lat" BETWEEN -90 AND 90),
	CONSTRAINT "chargers_lng_range" CHECK ("chargers"."lng" BETWEEN -180 AND 180),
	CONSTRAINT "chargers_power_kw_positive" CHECK ("chargers"."power_kw" > 0)
);
