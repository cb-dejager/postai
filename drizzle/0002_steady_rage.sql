ALTER TABLE "system_settings" ADD COLUMN "ai_provider" varchar(20);--> statement-breakpoint
ALTER TABLE "system_settings" ADD COLUMN "ollama_model" varchar(100);--> statement-breakpoint
ALTER TABLE "system_settings" ADD COLUMN "ollama_verified_at" timestamp with time zone;