// app/api/muse/relatorios/route.ts
// Recebe os relatórios que a Muse envia às 9h e às 16h e avisa os sócios por notificação no app.
// A Muse só consegue CRIAR relatórios por esta rota: não lê nem apaga outros dados.
//
// Variáveis na Vercel: MUSE_API_TOKEN e DATABASE_URL (as mesmas da rota de posts).
// Antes do deploy, rode no Neon o arquivo migracao-muse-relatorios.sql.
//
// POST /api/muse/relatorios
// Corpo:
// {
//   "data": "2026-12-04",
//   "turno": "manha",                 // "manha" (9h) ou "tarde" (16h)
//   "tipo": "email",                  // "email" | "postagens" | "redes" | "anuncios" | "sugestoes"
//   "resumo": "3 e-mails de clientes, 1 edital novo...",
//   "metricas": { "alcance": 1520, "gasto": 42.5 },   // opcional, só números
//   "itens": [ { "titulo": "...", "categoria": "...", "prioridade": "alta", ... } ]
// }
//
// Se a Muse enviar de novo o mesmo data + turno + tipo, o relatório é substituído,
// sem duplicar.

import { createHash, timingSafeEqual } from "node:crypto";
import { after, NextRequest, NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { avisoVarreduraMuse, type TurnoMuse } from "@/lib/regras/muse";
import { notificarSocios } from "@/lib/repositorio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TURNOS = ["manha", "tarde"] as const;
const TIPOS = ["email", "postagens", "redes", "anuncios", "sugestoes"] as const;
const PRIORIDADES = ["alta", "media", "baixa"] as const;

const LIMITE_ITENS = 100;
const LIMITE_RESUMO = 4000;
const LIMITE_CAMPO = 1000;
const DIAS_GUARDADOS = 90;
const LIMITE_METRICAS = 40;

type Item = {
  titulo: string;
  categoria: string | null;
  prioridade: (typeof PRIORIDADES)[number] | null;
  resumo: string | null;
  link: string | null;
  quando: string | null;
  status: string | null;
  rascunho: string | null;
  metricas: Record<string, number> | null;
};

function erro(mensagem: string, status: number) {
  return NextResponse.json({ error: mensagem }, { status });
}

function autorizado(req: NextRequest): boolean {
  const token = process.env.MUSE_API_TOKEN;
  if (!token || token.length < 32) return false;
  const header = req.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return false;
  const recebido = createHash("sha256").update(header.slice(7)).digest();
  const esperado = createHash("sha256").update(token).digest();
  return timingSafeEqual(recebido, esperado);
}

function texto(valor: unknown, limite = LIMITE_CAMPO): string | null {
  if (valor == null) return null;
  const s = String(valor).trim();
  return s ? s.slice(0, limite) : null;
}

function link(valor: unknown): string | null {
  const s = texto(valor);
  return s && /^https:\/\/\S+$/.test(s) ? s : null;
}

function quando(valor: unknown): string | null {
  const s = texto(valor, 40);
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

// Aceita só pares nome -> número, com nomes simples (ex.: "alcance", "custo_por_resultado").
function metricas(valor: unknown): Record<string, number> | null {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return null;
  const saida: Record<string, number> = {};
  for (const [chave, v] of Object.entries(valor as Record<string, unknown>)) {
    if (Object.keys(saida).length >= LIMITE_METRICAS) break;
    if (!/^[a-z][a-z0-9_]{0,39}$/.test(chave)) continue;
    const n = typeof v === "string" ? Number(v.replace(",", ".")) : v;
    if (typeof n === "number" && Number.isFinite(n)) saida[chave] = n;
  }
  return Object.keys(saida).length ? saida : null;
}

function normalizarItem(bruto: unknown): Item | null {
  if (!bruto || typeof bruto !== "object") return null;
  const i = bruto as Record<string, unknown>;
  const titulo = texto(i.titulo, 300);
  if (!titulo) return null;
  const prioridade = texto(i.prioridade, 10);
  return {
    titulo,
    categoria: texto(i.categoria, 60),
    prioridade: (PRIORIDADES as readonly string[]).includes(prioridade ?? "")
      ? (prioridade as Item["prioridade"])
      : null,
    resumo: texto(i.resumo),
    link: link(i.link),
    quando: quando(i.quando),
    status: texto(i.status, 40),
    rascunho: texto(i.rascunho, 3000),
    metricas: metricas(i.metricas),
  };
}

export async function POST(req: NextRequest) {
  if (!autorizado(req)) return erro("unauthorized", 401);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return erro("corpo deve ser JSON válido", 400);
  }

  const data = typeof body.data === "string" ? body.data : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || Number.isNaN(Date.parse(data))) {
    return erro("data deve ser AAAA-MM-DD", 400);
  }
  if (!(TURNOS as readonly unknown[]).includes(body.turno)) {
    return erro("turno deve ser manha ou tarde", 400);
  }
  if (!(TIPOS as readonly unknown[]).includes(body.tipo)) {
    return erro(`tipo deve ser um destes: ${TIPOS.join(", ")}`, 400);
  }
  const resumo = texto(body.resumo, LIMITE_RESUMO);
  if (!resumo) return erro("resumo é obrigatório", 400);

  const brutos = Array.isArray(body.itens) ? body.itens : [];
  if (brutos.length > LIMITE_ITENS) {
    return erro(`no máximo ${LIMITE_ITENS} itens por relatório`, 400);
  }
  const itens = brutos.map(normalizarItem).filter((i): i is Item => i !== null);

  const url = process.env.DATABASE_URL;
  if (!url) return erro("DATABASE_URL não configurada", 500);

  try {
    const sql = neon(url);
    const rows = await sql.query(
      `INSERT INTO muse_relatorios (data, turno, tipo, resumo, itens, metricas)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb)
       ON CONFLICT (data, turno, tipo)
       DO UPDATE SET resumo = EXCLUDED.resumo, itens = EXCLUDED.itens,
                     metricas = EXCLUDED.metricas,
                     atualizado_em = NOW(), lido = false
       RETURNING id, (xmax = 0) AS novo,
         -- Quantos relatórios desse turno já existiam antes deste (não conta o próprio).
         (SELECT count(*)::int FROM muse_relatorios m WHERE m.data = $1 AND m.turno = $2) AS antes`,
      [data, body.turno, body.tipo, resumo, JSON.stringify(itens), JSON.stringify(metricas(body.metricas) ?? {})],
    );
    // Limpeza: relatórios com mais de 90 dias saem do banco.
    await sql.query(
      `DELETE FROM muse_relatorios WHERE data < CURRENT_DATE - $1::int`,
      [DIAS_GUARDADOS],
    );
    const linha = (rows as Record<string, unknown>[])[0];
    // Um aviso só por varredura: sai com o primeiro relatório novo do turno, depois de responder
    // (a Muse não espera o envio). Reenvio de relatório não avisa de novo.
    if (linha.novo && Number(linha.antes) === 0) {
      const aviso = avisoVarreduraMuse(data, body.turno as TurnoMuse);
      after(() => notificarSocios(aviso).catch((e) => console.warn("[muse] aviso não enviado:", e instanceof Error ? e.message : e)));
    }
    return NextResponse.json(
      {
        id: String(linha.id),
        situacao: linha.novo ? "criado" : "substituido",
        itens_aceitos: itens.length,
        itens_descartados: brutos.length - itens.length,
      },
      { status: linha.novo ? 201 : 200 },
    );
  } catch (e) {
    console.error("POST /api/muse/relatorios", e);
    return erro("erro ao salvar relatório no Neon", 500);
  }
}
