ALTER TABLE "editais" ADD COLUMN "etapas" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "editais" ADD COLUMN "resultado" jsonb;