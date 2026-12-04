CREATE TABLE "editais" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fonte" text NOT NULL,
	"chave_fonte" text NOT NULL,
	"orgao" text NOT NULL,
	"titulo" text NOT NULL,
	"resumo" text DEFAULT '' NOT NULL,
	"link" text NOT NULL,
	"pdf_url" text,
	"tipo" text DEFAULT 'outro' NOT NULL,
	"publico" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"uf" text,
	"tema" text,
	"prazo" timestamp with time zone,
	"valor" numeric(16, 2),
	"valor_rotulo" text,
	"aberto" boolean DEFAULT true NOT NULL,
	"situacao" text DEFAULT 'nova' NOT NULL,
	"situacao_por" uuid,
	"situacao_em" timestamp with time zone,
	"visto_em" timestamp with time zone DEFAULT now() NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "radar_execucoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fonte" text NOT NULL,
	"ok" boolean NOT NULL,
	"encontrados" integer DEFAULT 0 NOT NULL,
	"novos" integer DEFAULT 0 NOT NULL,
	"erro" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "editais" ADD CONSTRAINT "editais_situacao_por_socios_id_fk" FOREIGN KEY ("situacao_por") REFERENCES "public"."socios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "editais_fonte_chave_idx" ON "editais" USING btree ("fonte","chave_fonte");--> statement-breakpoint
CREATE INDEX "editais_prazo_idx" ON "editais" USING btree ("prazo");--> statement-breakpoint
CREATE INDEX "radar_execucoes_criado_idx" ON "radar_execucoes" USING btree ("criado_em");