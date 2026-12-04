// Rotina diária do radar de editais (Vercel Cron, ver vercel.json).
// A Vercel chama com "Authorization: Bearer <CRON_SECRET>"; sem o segredo certo, responde 401.
// Variável na Vercel: CRON_SECRET (texto aleatório com 32 caracteres ou mais).
import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { executarRadar } from "@/lib/editais/radar";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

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
  return NextResponse.json({ ok: resultado.every((r) => r.ok), resultado });
}
