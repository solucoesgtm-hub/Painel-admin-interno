import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Aviso, CabecalhoPagina } from "@/components/ui/base";
import { data, hojeISO } from "@/lib/formato";
import { certidoesPedindoAtencao } from "@/lib/regras/documentos";
import { listarDocumentos } from "@/lib/repositorio";
import { exigirSocio } from "@/lib/sessao";
import { GestaoDocumentos } from "./gestao";

export const metadata: Metadata = { title: "Documentos e certidões" };

export default async function Documentos() {
  await exigirSocio();
  const hoje = hojeISO();
  const documentos = await listarDocumentos();
  const atencao = certidoesPedindoAtencao(documentos, hoje);
  const vencidas = atencao.filter((a) => a.s.tipo === "vencido");
  const vencendo = atencao.filter((a) => a.s.tipo === "vence");

  return (
    <>
      <Link href="/empresa" className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm text-tinta-3 hover:text-tinta">
        <ArrowLeft aria-hidden className="size-4" /> Nossa empresa
      </Link>
      <CabecalhoPagina
        titulo="Documentos e certidões"
        descricao="O que a GTM precisa ter em dia para se inscrever em editais e participar de licitações. O Hub avisa no celular 15 e 3 dias antes de uma certidão vencer."
      />

      {vencidas.length > 0 && (
        <Aviso tom="risco" titulo={vencidas.length === 1 ? "Certidão vencida" : `${vencidas.length} certidões vencidas`} className="mb-4">
          {vencidas.map((v) => `${v.d.nome} (venceu em ${data(v.d.validade!)})`).join("; ")}. Sem elas, a GTM é inabilitada em licitações.
        </Aviso>
      )}
      {vencendo.length > 0 && (
        <Aviso tom="alerta" titulo="Vencem em até 15 dias" className="mb-4">
          {vencendo.map((v) => `${v.d.nome} (${data(v.d.validade!)})`).join("; ")}.
        </Aviso>
      )}

      <GestaoDocumentos documentos={documentos} hoje={hoje} />

      <p className="mt-4 flex gap-2 px-1 text-xs text-tinta-3">
        <ShieldCheck aria-hidden className="size-4 shrink-0 text-ok" />
        O Hub guarda só o nome, as datas e o link. O arquivo fica no Google Drive da GTM, com o acesso que vocês já controlam.
      </p>
    </>
  );
}
