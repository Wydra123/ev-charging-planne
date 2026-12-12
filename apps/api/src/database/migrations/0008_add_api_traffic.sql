CREATE TABLE "api_traffic" (
	"hour" timestamp with time zone PRIMARY KEY NOT NULL,
	"requests" integer NOT NULL,
	"client_errors" integer NOT NULL,
	"server_errors" integer NOT NULL,
	"duration_ms" bigint NOT NULL
);
