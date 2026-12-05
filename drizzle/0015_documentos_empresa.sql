CREATE TABLE "documentos_empresa" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tipo" text NOT NULL,
	"nome" text NOT NULL,
	"validade" date,
	"emitido_em" date,
	"link" text DEFAULT '' NOT NULL,
	"observacoes" text DEFAULT '' NOT NULL,
	"atualizado_por" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "documentos_empresa" ADD CONSTRAINT "documentos_empresa_atualizado_por_socios_id_fk" FOREIGN KEY ("atualizado_por") REFERENCES "public"."socios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "documentos_empresa_validade_idx" ON "documentos_empresa" USING btree ("validade");