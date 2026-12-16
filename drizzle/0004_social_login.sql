ALTER TABLE "system_settings" ADD COLUMN "google_client_id" varchar(255);--> statement-breakpoint
ALTER TABLE "system_settings" ADD COLUMN "google_client_secret" text;--> statement-breakpoint
ALTER TABLE "system_settings" ADD COLUMN "apple_client_id" varchar(255);--> statement-breakpoint
ALTER TABLE "system_settings" ADD COLUMN "apple_team_id" varchar(64);--> statement-breakpoint
ALTER TABLE "system_settings" ADD COLUMN "apple_key_id" varchar(64);--> statement-breakpoint
ALTER TABLE "system_settings" ADD COLUMN "apple_secret" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "google_id" varchar(255);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "apple_id" varchar(255);--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_google_id_unique" UNIQUE("google_id");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_apple_id_unique" UNIQUE("apple_id");