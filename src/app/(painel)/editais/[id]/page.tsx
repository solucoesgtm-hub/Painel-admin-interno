import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, CalendarClock, CheckCircle2, CircleHelp, ExternalLink, FileText, MapPin, Sparkles, Users, Wallet, XCircle } from "lucide-react";
import { CabecalhoCartao, Cartao, cn, Etiqueta } from "@/components/ui/base";
import { brl, data, dataHora } from "@/lib/formato";
import { avaliarEncaixe, diasAtePrazo, NOME_FONTE, NOME_PUBLICO, NOME_TIPO_EDITAL, type MotivoEncaixe } from "@/lib/regras/radar-editais";
import { estadoIa } from "@/lib/ia/estado";
import { datasParaAgenda } from "@/lib/regras/analise-edital";
import { buscarEditalRadar, buscarEmpresa, listarDocumentos, listarSocios } from "@/lib/repositorio";
import { hojeISO } from "@/lib/formato";
import { exigirSocio } from "@/lib/sessao";
import { EtiquetaEncaixe, EtiquetaSituacao, perfilDaEmpresa } from "../comum";
import { DEPOIS_DO_ENVIO } from "@/lib/regras/acompanhamento-edital";
import { Acompanhamento } from "./acompanhamento";
import { BotaoAgenda } from "./agenda";
import { AnaliseCompleta } from "./analise";
import { BotaoAnalisar } from "./analisar";
import { BotoesSituacao } from "./situacao";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  await exigirSocio();
  const e = await buscarEditalRadar((await params).id).catch(() => null);
  return { title: e?.titulo.slice(0, 60) ?? "Edital" };
}

const ICONE_MOTIVO: Record<MotivoEncaixe["tipo"], { icone: typeof CheckCircle2; classe: string; nome: string }> = {
  impeditivo: { icone: XCircle, classe: "text-risco", nome: "Impede" },
  atencao: { icone: AlertTriangle, classe: "text-alerta", nome: "Atenção" },
  bom: { icone: CheckCircle2, classe: "text-ok", nome: "A favor" },
};

export default async function FichaEdital({ params }: { params: Promise<{ id: string }> }) {
  const socio = await exigirSocio();
  const { id } = await params;
  if (!/^[\w-]{1,64}$/.test(id)) notFound();
  const [e, empresa, ia, socios, documentosGtm] = await Promise.all([buscarEditalRadar(id).catch(() => null), buscarEmpresa(), estadoIa(), listarSocios(), listarDocumentos().catch(() => [])]);
  if (!e) notFound();
  const agora = new Date();
  const encaixe = avaliarEncaixe(e, perfilDaEmpresa(empresa), agora);
  const dias = diasAtePrazo(e.prazo, agora);
  const analise = e.analise ?? null;
  const datas = e.situacao === "descartado" ? [] : datasParaAgenda(e, analise?.conteudo ?? null, agora);

  return (
    <>
      <Link href="/editais" className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm text-tinta-3 hover:text-tinta">
        <ArrowLeft aria-hidden className="size-4" /> Todos os editais
      </Link>

      <header className="animate-surgir mb-4 rounded-xl border border-areia bg-papel p-5 shadow-cartao sm:p-6">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-grafite px-2 py-0.5 text-[11px] font-semibold tracking-wide text-white">{NOME_FONTE[e.fonte]}</span>
          {!DEPOIS_DO_ENVIO.includes(e.situacao) && <EtiquetaEncaixe nivel={encaixe.nivel} />}
          <Etiqueta tom="neutro">{NOME_TIPO_EDITAL[e.tipo]}</Etiqueta>
          <EtiquetaSituacao situacao={e.situacao} />
          {!e.aberto && <Etiqueta tom="neutro">Saiu da lista oficial</Etiqueta>}
        </div>
        <h1 className="mt-3 text-xl font-semibold leading-snug tracking-tight sm:text-2xl">{e.titulo}</h1>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Bloco icone={CalendarClock} rotulo="Prazo">
            {e.prazo ? (
              <>
                {data(e.prazo)}
                {dias !== null && <span className={cn("block text-[13px] font-normal", dias < 0 ? "text-tinta-3" : dias <= 7 ? "text-risco" : "text-tinta-3")}>{dias < 0 ? "Encerrado" : `faltam ${dias} ${dias === 1 ? "dia" : "dias"}`}</span>}
              </>
            ) : (
              <span className="text-tinta-2">Ver no edital</span>
            )}
          </Bloco>
          <Bloco icone={Wallet} rotulo="Valor">
            {e.valor !== null ? (
              <>
                {brl(e.valor)}
                <span className="block text-[13px] font-normal text-tinta-3">{e.valorRotulo}</span>
              </>
            ) : (
              <span className="text-tinta-2">Ver no edital</span>
            )}
          </Bloco>
          <Bloco icone={MapPin} rotulo="Abrangência">
            {e.uf === "BR" ? "Todo o Brasil" : e.uf ?? "Ver no edital"}
            {e.tema && <span className="block text-[13px] font-normal text-tinta-3">{e.tema}</span>}
          </Bloco>
        </div>
        <div className="mt-5 flex flex-col gap-3 border-t border-areia pt-4 lg:flex-row lg:items-center lg:justify-between">
          <BotoesSituacao id={e.id} atual={e.situacao} />
          <div className="flex flex-wrap gap-2">
            <BotaoAgenda id={e.id} datas={datas} socios={socios.map((s) => ({ id: s.id, nome: s.nome }))} socioAtualId={socio.id} agendaEm={e.agendaEm} />
            {e.pdfUrl && (
              <a href={e.pdfUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-areia-2 bg-superficie px-5 text-sm font-semibold text-tinta hover:border-tinta-3/50">
                <FileText aria-hidden className="size-4" /> Edital oficial (PDF)<span className="sr-only"> (abre em nova aba)</span>
              </a>
            )}
            <a href={e.link} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-medium text-azul-escuro hover:underline">
              <ExternalLink aria-hidden className="size-4" /> Página oficial ({NOME_FONTE[e.fonte]})<span className="sr-only"> (abre em nova aba)</span>
            </a>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          {DEPOIS_DO_ENVIO.includes(e.situacao) && <Acompanhamento edital={e} nomes={Object.fromEntries(socios.map((s) => [s.id, s.nome]))} />}

          <Cartao className="animate-surgir escala-2">
            <CabecalhoCartao titulo="Resumo" descricao={`Texto da página oficial (${NOME_FONTE[e.fonte]})`} />
            <div className="space-y-4 p-5 sm:p-6">
              <p className="whitespace-pre-line text-[15px] leading-relaxed text-tinta-2">{e.resumo || "A fonte não publicou resumo na lista. Abra o edital oficial."}</p>
              {e.publico.length > 0 && (
                <div>
                  <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-tinta-3"><Users aria-hidden className="size-3.5" />Público-alvo</p>
                  <div className="flex flex-wrap gap-1.5">
                    {e.publico.map((p) => (
                      <Etiqueta key={p} tom="neutro">{NOME_PUBLICO[p]}</Etiqueta>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </Cartao>

          <Cartao className="animate-surgir escala-3">
            <div className="flex items-start gap-3 p-5 sm:p-6">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-azul-suave text-azul-escuro"><Sparkles aria-hidden className="size-5" /></span>
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-semibold tracking-tight">Análise completa do edital</h2>
                <p className="mb-4 mt-1 text-sm text-tinta-3">
                  {analise
                    ? "Cronograma, critérios, documentos e requisitos lidos do PDF oficial. Confira os trechos no edital antes de se inscrever."
                    : "Lê o PDF oficial e traz cronograma e fases, critérios de avaliação com pesos, documentos exigidos, requisitos marcados contra o perfil da GTM (com página e trecho) e pontos de atenção."}
                </p>
                <BotaoAnalisar id={e.id} temPdf={!!e.pdfUrl || !!analise?.pdfUrl || e.fonte === "pncp"} comIa={ia.tipo === "ligada"} jaAnalisado={!!analise} />
              </div>
            </div>
          </Cartao>

          {analise && <AnaliseCompleta analise={analise} documentosGtm={documentosGtm} hoje={hojeISO(agora)} />}
        </div>

        <Cartao className="animate-surgir escala-2">
          <CabecalhoCartao titulo="Encaixe com a GTM" descricao={DEPOIS_DO_ENVIO.includes(e.situacao) ? "Triagem feita antes da inscrição, com o perfil de Nossa empresa" : "Calculado por regras com o perfil de Nossa empresa"} acao={<EtiquetaEncaixe nivel={encaixe.nivel} />} />
          <ul className="divide-y divide-areia">
            {encaixe.motivos.map((m, i) => {
              const s = ICONE_MOTIVO[m.tipo];
              return (
                <li key={i} className="flex gap-3 px-5 py-3 text-sm">
                  <s.icone aria-hidden className={cn("mt-0.5 size-4 shrink-0", s.classe)} />
                  <span>
                    <span className="sr-only">{s.nome}: </span>
                    {m.texto}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="flex gap-2 border-t border-areia px-5 py-3 text-xs text-tinta-3">
            <CircleHelp aria-hidden className="size-4 shrink-0" />
            O encaixe é uma triagem rápida a partir da lista oficial. Confirme as regras no edital. Visto pelo radar em {dataHora(e.vistoEm)}.
          </p>
        </Cartao>
      </div>
    </>
  );
}

function Bloco({ icone: Icone, rotulo, children }: { icone: typeof CalendarClock; rotulo: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg bg-superficie-2 px-4 py-3">
      <p className="flex items-center gap-1.5 text-xs font-medium text-tinta-3"><Icone aria-hidden className="size-3.5" />{rotulo}</p>
      <p className="numeros mt-1 text-lg font-semibold text-tinta">{children}</p>
    </div>
  );
}
