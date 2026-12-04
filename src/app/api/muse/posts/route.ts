// app/api/muse/posts/route.ts
// API do painel GTM para a Muse — Next.js + Neon (Postgres) na Vercel.
//
// Variáveis na Vercel (Settings -> Environment Variables), nunca no código:
//   MUSE_API_TOKEN — chave longa e aleatória, só para a Muse.
//   DATABASE_URL   — conexão do Neon (provavelmente já existe no projeto).
//
// Antes do deploy, rode no Neon o arquivo migracao-muse.sql.
//
// Rotas:
//   GET   /api/muse/posts?perfil=gtm&rede=facebook&turno=manha&data=2026-12-05&limite=20
//   PATCH /api/muse/posts?id=123

import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// A GTM publica só no próprio perfil (Instagram e página do Facebook da empresa).
// Os posts nascem no painel, quando um sócio aprova uma sugestão da Muse (tela Posts).
const PERFIS = ["gtm"] as const;
const REDES = ["facebook", "instagram"] as const;
const TURNOS = ["manha", "tarde"] as const;

type Post = {
  id: string;
  perfil: string;
  rede: string;
  destino: string;
  grupo: string | null;
  texto: string;
  midia_url: string | null;
  tipo_midia: string | null;
  turno: string | null;
  data: string | null;
  status: "pending" | "published" | "failed";
  post_url: string | null;
  published_at: string | null;
  erro: string | null;
};

const COLUNAS = `id, perfil, rede, destino, grupo, texto, midia_url, tipo_midia,
  turno, data, status, post_url, published_at, erro`;

function getSql() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não configurada na Vercel");
  return neon(url);
}

function iso(valor: unknown, soData = false): string | null {
  if (valor == null) return null;
  if (valor instanceof Date) {
    return soData ? valor.toISOString().slice(0, 10) : valor.toISOString();
  }
  return String(valor);
}

function toPost(row: Record<string, unknown>): Post {
  return {
    id: String(row.id),
    perfil: String(row.perfil),
    rede: String(row.rede),
    destino: String(row.destino ?? row.grupo ?? ""),
    grupo: (row.grupo as string | null) ?? null,
    texto: String(row.texto ?? ""),
    midia_url: (row.midia_url as string | null) ?? null,
    tipo_midia: (row.tipo_midia as string | null) ?? null,
    turno: (row.turno as string | null) ?? null,
    data: iso(row.data, true),
    status: row.status as Post["status"],
    post_url: (row.post_url as string | null) ?? null,
    published_at: iso(row.published_at),
    erro: (row.erro as string | null) ?? null,
  };
}

function erro(mensagem: string, status: number) {
  return NextResponse.json({ error: mensagem }, { status });
}

// ---------------------------------------------------------------------------
// Autenticação: só quem tem o MUSE_API_TOKEN. Não é o login dos sócios.
// A comparação é feita em tempo constante, para não vazar a chave aos poucos.
// ---------------------------------------------------------------------------
function autorizado(req: NextRequest): boolean {
  const token = process.env.MUSE_API_TOKEN;
  if (!token || token.length < 32) return false;
  const header = req.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return false;
  const recebido = createHash("sha256").update(header.slice(7)).digest();
  const esperado = createHash("sha256").update(token).digest();
  return timingSafeEqual(recebido, esperado);
}

function valido<T extends readonly string[]>(lista: T, valor: string | null) {
  return valor === null || (lista as readonly string[]).includes(valor);
}

const DATA_RE = /^\d{4}-\d{2}-\d{2}$/;

// GET: lista posts pendentes, com filtros opcionais.
export async function GET(req: NextRequest) {
  if (!autorizado(req)) return erro("unauthorized", 401);

  const p = req.nextUrl.searchParams;
  const status = p.get("status");
  const perfil = p.get("perfil");
  const rede = p.get("rede");
  const turno = p.get("turno");
  const data = p.get("data");
  const limite = Math.min(Math.max(Number(p.get("limite") ?? 50) || 50, 1), 100);

  if (status !== null && status !== "pending") {
    return erro("esta rota lista apenas status=pending", 400);
  }
  if (!valido(PERFIS, perfil)) return erro("perfil inválido", 400);
  if (!valido(REDES, rede)) return erro("rede inválida", 400);
  if (!valido(TURNOS, turno)) return erro("turno inválido", 400);
  if (data !== null && !DATA_RE.test(data)) return erro("data deve ser AAAA-MM-DD", 400);

  try {
    const sql = getSql();
    const rows = await sql.query(
      `SELECT ${COLUNAS}
         FROM posts
        WHERE status = 'pending'
          AND ($1::text IS NULL OR perfil = $1)
          AND ($2::text IS NULL OR rede = $2)
          AND ($3::text IS NULL OR turno = $3)
          AND ($4::date IS NULL OR data = $4)
        ORDER BY data ASC NULLS LAST, created_at ASC
        LIMIT $5`,
      [perfil, rede, turno, data, limite],
    );
    return NextResponse.json({ posts: (rows as Record<string, unknown>[]).map(toPost) });
  } catch (e) {
    console.error("GET /api/muse/posts", e);
    return erro("erro ao ler posts no Neon", 500);
  }
}

// PATCH: registra o resultado de um post que estava pendente.
// Publicado: { "status": "published", "post_url": "https://...", "published_at": "2026-12-04T10:00:00-03:00" }
// Falhou:    { "status": "failed", "erro": "grupo exige aprovação do admin" }
export async function PATCH(req: NextRequest) {
  if (!autorizado(req)) return erro("unauthorized", 401);

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return erro("id é obrigatório", 400);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return erro("corpo deve ser JSON válido", 400);
  }

  const status = body.status;
  let postUrl: string | null = null;
  let publicadoEm: string | null = null;
  let motivo: string | null = null;

  if (status === "published") {
    if (typeof body.post_url !== "string" || !/^https:\/\/\S+$/.test(body.post_url)) {
      return erro("post_url deve ser um link https", 400);
    }
    postUrl = body.post_url;
    const quando = body.published_at == null ? new Date() : new Date(String(body.published_at));
    if (Number.isNaN(quando.getTime())) return erro("published_at inválido", 400);
    publicadoEm = quando.toISOString();
  } else if (status === "failed") {
    if (typeof body.erro !== "string" || !body.erro.trim()) {
      return erro("informe o motivo em erro", 400);
    }
    motivo = body.erro.trim().slice(0, 500);
  } else {
    return erro("status deve ser published ou failed", 400);
  }

  try {
    const sql = getSql();
    // Só altera posts ainda pendentes e grava o registro no mesmo comando.
    const rows = await sql.query(
      `WITH alterado AS (
         UPDATE posts
            SET status = $2, post_url = $3, published_at = $4, erro = $5, updated_at = NOW()
          WHERE id::text = $1 AND status = 'pending'
          RETURNING ${COLUNAS}
       ), registro AS (
         INSERT INTO muse_log (post_id, status, post_url, erro)
         SELECT id::text, status, post_url, erro FROM alterado
       )
       SELECT * FROM alterado`,
      [id, status, postUrl, publicadoEm, motivo],
    );
    const lista = rows as Record<string, unknown>[];
    if (lista.length) return NextResponse.json({ post: toPost(lista[0]) });

    const existe = await sql.query(`SELECT status FROM posts WHERE id::text = $1`, [id]);
    if ((existe as unknown[]).length === 0) return erro("post não encontrado", 404);
    return erro("post já foi finalizado e não pode ser alterado", 409);
  } catch (e) {
    console.error("PATCH /api/muse/posts", e);
    return erro("erro ao atualizar post no Neon", 500);
  }
}
