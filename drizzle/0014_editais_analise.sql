ALTER TABLE "editais" ADD COLUMN "analise" jsonb;--> statement-breakpoint
ALTER TABLE "editais" ADD COLUMN "analise_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "editais" ADD COLUMN "agenda_em" timestamp with time zone;