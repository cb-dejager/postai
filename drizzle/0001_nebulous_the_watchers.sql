ALTER TABLE "system_settings" ADD COLUMN "openai_api_key" text;--> statement-breakpoint
ALTER TABLE "system_settings" ADD COLUMN "openai_model" varchar(100) DEFAULT 'gpt-4o';--> statement-breakpoint
ALTER TABLE "system_settings" ADD COLUMN "openai_verified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "system_settings" ADD COLUMN "stripe_verified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "system_settings" ADD COLUMN "stripe_webhook_verified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "system_settings" ADD COLUMN "smtp_verified_at" timestamp with time zone;