import type { Metadata } from "next";
import Link from "next/link";
import { Archive, ChevronRight } from "lucide-react";
import { CabecalhoPagina, Cartao } from "@/components/ui/base";
import { dataHora } from "@/lib/formato";
import { nomeEtapa } from "@/lib/regras/funil";
import { listarLeads, listarLeadsArquivados, listarSocios } from "@/lib/repositorio";
import { exigirSocio } from "@/lib/sessao";
import { Funil } from "./funil";

export const metadata: Metadata = { title: "Leads e clientes" };

export default async function PaginaLeads({ searchParams }: { searchParams: Promise<{ novo?: string }> }) {
  const socio = await exigirSocio();
  const [leads, arquivados, socios, p] = await Promise.all([listarLeads(), listarLeadsArquivados(), listarSocios(), searchParams]);
  return (
    <>
      <CabecalhoPagina
        titulo="Leads e clientes"
        descricao="Do primeiro contato à manutenção. Todo card tem cadastrante, próximo passo e data; cards parados há mais de 7 dias ficam marcados."
      />
      <Funil leadsIniciais={leads} socios={socios} socioAtualId={socio.id} abrirNovo={p.novo === "1"} />
      {arquivados.length > 0 && (
        <Cartao className="mt-4">
          <details className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-5 py-3 text-sm font-medium text-tinta-2 hover:text-tinta sm:px-6 [&::-webkit-details-marker]:hidden">
              <Archive aria-hidden className="size-4 text-tinta-3" />
              Arquivados ({arquivados.length})
              <ChevronRight aria-hidden className="ml-auto size-4 text-tinta-3 transition-transform group-open:rotate-90" />
            </summary>
            <ul className="divide-y divide-areia border-t border-areia">
              {arquivados.map((l) => (
                <li key={l.id}>
                  <Link href={`/leads/${l.id}`} className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-0.5 px-5 py-3 text-sm hover:bg-superficie-2/60 sm:px-6">
                    <span className="font-medium text-tinta">{l.nome}</span>
                    <span className="text-tinta-3">{nomeEtapa(l.etapa)}</span>
                    <span className="numeros ml-auto text-xs text-tinta-3">Arquivado em {dataHora(l.arquivadoEm!)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        </Cartao>
      )}
    </>
  );
}
