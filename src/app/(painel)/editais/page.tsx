import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, CircleHelp, Flag, Radar, ShieldCheck, Timer } from "lucide-react";
import { CabecalhoPagina, Cartao, CabecalhoCartao, Metrica } from "@/components/ui/base";
import { brl, dataHora, data, pct } from "@/lib/formato";
import { DEPOIS_DO_ENVIO, motivosDeReprovacao, resumoResultados } from "@/lib/regras/acompanhamento-edital";
import { avaliarEncaixe, diasAtePrazo, FONTES_EDITAIS, NOME_FONTE, ordenarEditais } from "@/lib/regras/radar-editais";
import { buscarEmpresa, listarEditaisRadar, listarExecucoesRadar } from "@/lib/repositorio";
import { exigirSocio } from "@/lib/sessao";
import { perfilDaEmpresa } from "./comum";
import { BotaoBuscarAgora, ListaEditais } from "./lista";

export const metadata: Metadata = { title: "Editais" };

export default async function Editais({ searchParams }: { searchParams: Promise<{ encaixe?: string }> }) {
  await exigirSocio();
  const { encaixe: filtro } = await searchParams;
  const [editais, execucoes, empresa] = await Promise.all([listarEditaisRadar(), listarExecucoesRadar(), buscarEmpresa()]);
  const perfil = perfilDaEmpresa(empresa);
  const agora = new Date();

  // Fora da lista oficial e sem decisão dos sócios, o edital some da tela (fica guardado no banco).
  const visiveis = editais.filter((e) => e.aberto || ["acompanhando", "inscrever", ...DEPOIS_DO_ENVIO].includes(e.situacao));
  const resultados = resumoResultados(editais);
  const motivos = motivosDeReprovacao(editais, 3);
  const itens = ordenarEditais(visiveis.map((e) => ({ ...e, encaixe: avaliarEncaixe(e, perfil, agora) })));
  const ativos = itens.filter((i) => i.situacao !== "descartado");
  const encaixa = ativos.filter((i) => i.encaixe.nivel === "encaixa").length;
  const talvez = ativos.filter((i) => i.encaixe.nivel === "talvez").length;
  const inscrever = ativos.filter((i) => i.situacao === "inscrever").length;
  const proximos = ativos.filter((i) => {
    const d = diasAtePrazo(i.prazo, agora);
    return i.encaixe.nivel !== "nao" && d !== null && d >= 0 && d <= 15;
  }).length;

  return (
    <>
      <CabecalhoPagina
        titulo="Busca de editais"
        descricao="O radar lê todo dia as chamadas de fomento da FAPES, FINEP, CNPq e BNDES e as licitações de software no PNCP, e compara cada uma com o perfil da GTM. Confira sempre o edital oficial antes de se inscrever."
        acoes={<BotaoBuscarAgora />}
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metrica className="animate-surgir escala-1" rotulo="Encaixam" valor={encaixa} icone={CheckCircle2} tom="ok" detalhe="Sem impedimento nem ponto de atenção" />
        <Metrica className="animate-surgir escala-2" rotulo="Talvez" valor={talvez} icone={CircleHelp} tom="alerta" detalhe="Pedem conferência no edital" />
        <Metrica className="animate-surgir escala-3" rotulo="Vamos nos inscrever" valor={inscrever} icone={Flag} tom="azul" detalhe="Escolhidos pelos sócios" />
        <Metrica className="animate-surgir escala-4" rotulo="Prazo em até 15 dias" valor={proximos} icone={Timer} tom={proximos ? "risco" : "neutro"} detalhe="Entre os que encaixam ou talvez" />
      </div>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[1fr_320px]">
        <ListaEditais itens={itens} agora={agora.toISOString()} encaixeInicial={filtro === "encaixa" || filtro === "talvez" || filtro === "nao" || filtro === "inscritos" ? filtro : "todos"} />

        <div className="space-y-4">
          {resultados.total.enviados > 0 && (
            <Cartao className="animate-surgir escala-2">
              <CabecalhoCartao
                titulo="Resultados da GTM"
                descricao={`${resultados.total.enviados} ${resultados.total.enviados === 1 ? "inscrição enviada" : "inscrições enviadas"} · ${resultados.total.emAndamento} sem resposta final`}
              />
              <div className="grid grid-cols-2 gap-2 p-5">
                <Numero rotulo="Ganhos" valor={String(resultados.total.ganhos)} />
                <Numero rotulo="Não aprovados" valor={String(resultados.total.perdidos)} />
                <Numero rotulo="Taxa de sucesso" valor={resultados.total.taxa === null ? "—" : pct(resultados.total.taxa)} />
                <Numero rotulo="Valor ganho" valor={brl(resultados.total.valorGanho)} />
              </div>
              <ul className="divide-y divide-areia border-t border-areia text-sm">
                {(["fomento", "licitacao"] as const).map((g) => {
                  const x = resultados[g];
                  if (!x.enviados) return null;
                  return (
                    <li key={g} className="flex items-center justify-between gap-3 px-5 py-3">
                      <span className="font-medium text-tinta">{g === "fomento" ? "Fomento" : "Licitações"}</span>
                      <span className="numeros text-[13px] text-tinta-3">
                        {x.ganhos} de {x.ganhos + x.perdidos} {x.ganhos + x.perdidos === 1 ? "respondido" : "respondidos"}
                        {x.taxa !== null ? ` · ${pct(x.taxa)}` : ""}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {motivos.length > 0 && (
                <div className="border-t border-areia px-5 py-3">
                  <p className="mb-1.5 text-xs font-medium text-tinta-3">Por que não fomos aprovados</p>
                  <ul className="space-y-1.5 text-[13px]">
                    {motivos.map((m) => (
                      <li key={m.id}>
                        <Link href={`/editais/${m.id}`} className="text-tinta hover:text-azul-escuro hover:underline">{m.motivo.length > 120 ? `${m.motivo.slice(0, 119)}…` : m.motivo}</Link>
                        {m.nota && <span className="numeros text-tinta-3"> · nota {m.nota}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="border-t border-areia px-5 py-2">
                <Link href="/editais?encaixe=inscritos" className="inline-flex min-h-11 items-center text-sm font-medium text-azul-escuro hover:underline">Ver inscrições</Link>
              </div>
            </Cartao>
          )}

          <Cartao className="animate-surgir escala-2">
            <CabecalhoCartao titulo="Radar" descricao="Todo dia às 6h. Buscar agora atualiza as fontes de fomento; o PNCP só na rotina das 6h." />
            <ul className="divide-y divide-areia">
              {FONTES_EDITAIS.map((f) => {
                const x = execucoes.find((e) => e.fonte === f);
                return (
                  <li key={f} className="flex items-start gap-3 px-5 py-3.5 text-sm">
                    {!x ? (
                      <Radar aria-hidden className="mt-0.5 size-4 shrink-0 text-tinta-3" />
                    ) : x.ok ? (
                      <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-ok" />
                    ) : (
                      <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-risco" />
                    )}
                    <div className="min-w-0">
                      <p className="font-medium text-tinta">{NOME_FONTE[f]}{f === "pncp" && <span className="font-normal text-tinta-3"> · licitações</span>}</p>
                      <p className="text-[13px] text-tinta-3">
                        {!x
                          ? "Ainda não buscou."
                          : x.ok
                            ? `${dataHora(x.criadoEm)} · ${x.encontrados} ${x.encontrados === 1 ? "aberto" : "abertos"},${x.novos} ${x.novos === 1 ? "novo" : "novos"}`
                            : `Falhou em ${dataHora(x.criadoEm)}: ${x.erro ?? "erro"}`}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Cartao>

          <Cartao className="animate-surgir escala-3">
            <CabecalhoCartao titulo="Perfil usado no encaixe" descricao="Vem de Nossa empresa" />
            <dl className="space-y-3 p-5 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-tinta-3">Porte</dt><dd className="font-medium">MEI</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-tinta-3">Sede</dt><dd className="text-right font-medium">{empresa.municipio || "—"} · {perfil.uf}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-tinta-3">Abertura</dt><dd className="font-medium">{empresa.abertura ? data(empresa.abertura) : "Não cadastrada"}</dd></div>
              <div><dt className="text-tinta-3">Atividade</dt><dd className="mt-0.5">{empresa.atividadePrincipal || "Não cadastrada"}</dd></div>
              <div><dt className="text-tinta-3">Temas que contam a favor</dt><dd className="mt-0.5 text-tinta-2">IA, software, digital, automação, atendimento, startups, comércio e varejo</dd></div>
            </dl>
            <div className="border-t border-areia px-5 py-3">
              <Link href="/empresa" className="inline-flex min-h-11 items-center text-sm font-medium text-azul-escuro hover:underline">Editar Nossa empresa</Link>
            </div>
          </Cartao>

          <p className="flex gap-2 px-1 text-xs text-tinta-3">
            <ShieldCheck aria-hidden className="size-4 shrink-0 text-ok" />
            O radar só lê páginas públicas dos órgãos. Nenhuma inscrição ou proposta é feita pelo painel: quem participa é um sócio. Editais novos que encaixam, prazos dos marcados para inscrever (7, 3 e 1 dia antes) e falhas do radar chegam como notificação no celular.
          </p>
        </div>
      </div>
    </>
  );
}

function Numero({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="rounded-lg bg-superficie-2 px-3.5 py-3">
      <p className="text-xs text-tinta-3">{rotulo}</p>
      <p className="numeros mt-0.5 text-lg font-semibold text-tinta">{valor}</p>
    </div>
  );
}
