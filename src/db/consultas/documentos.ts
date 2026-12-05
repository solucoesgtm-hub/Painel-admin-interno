// Documentos da GTM (certidões, CCMEI, atestados). Toda alteração grava no histórico, no mesmo lote.
import { asc, eq } from "drizzle-orm";
import type { DadosDocumento, DocumentoEmpresa, TipoDocumento } from "@/lib/regras/documentos";
import { db } from "../index";
import { documentosEmpresa, historico } from "../schema";

export async function listarDocumentos(): Promise<DocumentoEmpresa[]> {
  const linhas = await db.select().from(documentosEmpresa).orderBy(asc(documentosEmpresa.tipo), asc(documentosEmpresa.nome));
  return linhas.map((l) => ({
    id: l.id,
    tipo: l.tipo as TipoDocumento,
    nome: l.nome,
    validade: l.validade,
    emitidoEm: l.emitidoEm,
    link: l.link,
    observacoes: l.observacoes,
    atualizadoEm: (l.atualizadoEm ?? l.criadoEm).toISOString(),
  }));
}

const campos = (d: DadosDocumento) => ({
  tipo: d.tipo,
  nome: d.nome,
  validade: d.validade || null,
  emitidoEm: d.emitidoEm || null,
  link: d.link,
  observacoes: d.observacoes,
});

/** Cria (sem id) ou atualiza. Devolve o id, ou null se o id não existe. */
export async function salvarDocumento(d: DadosDocumento, socioId: string): Promise<string | null> {
  if (d.id) {
    const [atual] = await db.select({ id: documentosEmpresa.id }).from(documentosEmpresa).where(eq(documentosEmpresa.id, d.id));
    if (!atual) return null;
    await db.batch([
      db.update(documentosEmpresa).set({ ...campos(d), atualizadoPor: socioId, atualizadoEm: new Date() }).where(eq(documentosEmpresa.id, d.id)),
      db.insert(historico).values({ atorTipo: "socio", atorId: socioId, acao: "editou", entidade: "documento", entidadeId: d.id, detalhes: { nome: d.nome, validade: d.validade || null } }),
    ]);
    return d.id;
  }
  const id = crypto.randomUUID();
  await db.batch([
    db.insert(documentosEmpresa).values({ id, ...campos(d), atualizadoPor: socioId }),
    db.insert(historico).values({ atorTipo: "socio", atorId: socioId, acao: "criou", entidade: "documento", entidadeId: id, detalhes: { nome: d.nome, validade: d.validade || null } }),
  ]);
  return id;
}

export async function excluirDocumento(id: string, socioId: string): Promise<boolean> {
  const [atual] = await db.select({ nome: documentosEmpresa.nome }).from(documentosEmpresa).where(eq(documentosEmpresa.id, id));
  if (!atual) return false;
  await db.batch([
    db.delete(documentosEmpresa).where(eq(documentosEmpresa.id, id)),
    db.insert(historico).values({ atorTipo: "socio", atorId: socioId, acao: "excluiu", entidade: "documento", entidadeId: id, detalhes: { nome: atual.nome } }),
  ]);
  return true;
}
