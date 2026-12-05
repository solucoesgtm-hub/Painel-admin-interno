// Rotina diária do radar de editais (Vercel Cron, ver vercel.json): busca em todas as fontes e manda os alertas.
// A Vercel chama com "Authorization: Bearer <CRON_SECRET>"; sem o segredo certo, responde 401.
// Variável na Vercel: CRON_SECRET (texto aleatório com 32 caracteres ou mais).
import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { enviarAlertasDoRadar } from "@/lib/editais/alertas";
import { executarRadar } from "@/lib/editais/radar";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// O PNCP responde devagar (~20 s por página): a rotina precisa de alguns minutos.
export const maxDuration = 300;

function autorizado(req: NextRequest): boolean {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || segredo.length < 32) return false;
  const header = req.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return false;
  const recebido = createHash("sha256").update(header.slice(7)).digest();
  const esperado = createHash("sha256").update(segredo).digest();
  return timingSafeEqual(recebido, esperado);
}

export async function GET(req: NextRequest) {
  if (!autorizado(req)) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  const resultado = await executarRadar();
  // Uma vez por dia: editais novos, prazos, certidões vencendo e fontes com falha viram notificação.
  const alertas = await enviarAlertasDoRadar(resultado, { lembretes: true }).catch((e) => ({ erro: e instanceof Error ? e.message : "falha nos alertas" }));
  return NextResponse.json({ ok: resultado.every((r) => r.ok), resultado: resultado.map(({ novasChaves: _, ...r }) => r), alertas });
}
