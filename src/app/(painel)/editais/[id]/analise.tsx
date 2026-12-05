// Análise completa do edital na ficha: recomendação, valores, cronograma, fases, critérios, documentos,
// requisitos marcados contra o perfil da GTM (com página e trecho) e pontos de atenção.
import Link from "next/link";
import { AlertTriangle, CheckCircle2, CircleHelp, FileText, ListChecks, Scale, XCircle, type LucideIcon } from "lucide-react";
import { CabecalhoCartao, Cartao, cn, Etiqueta, type Tom } from "@/components/ui/base";
import { brl, data, dataHora } from "@/lib/formato";
import { NOME_DECISAO, requisitosDaAnalise, vereditoDaAnalise, type AnaliseEdital, type AnaliseSalva } from "@/lib/regras/analise-edital";
import { cruzarDocumento, type CruzamentoDocumento, type DocumentoEmpresa } from "@/lib/regras/documentos";
import type { Marcacao } from "@/lib/regras/editais";

const MARCACAO: Record<Marcacao, { nome: string; icone: LucideIcon; classe: string }> = {
  atende: { nome: "Atende", icone: CheckCircle2, classe: "text-ok" },
  nao_atende: { nome: "Não atende", icone: XCircle, classe: "text-risco" },
  verificar: { nome: "Verificar", icone: CircleHelp, classe: "text-alerta" },
};

const TOM_DECISAO: Record<AnaliseEdital["recomendacao"]["decisao"], Tom> = { inscrever: "ok", avaliar: "alerta", nao_inscrever: "risco" };
const ICONE_DECISAO: Record<AnaliseEdital["recomendacao"]["decisao"], LucideIcon> = { inscrever: CheckCircle2, avaliar: CircleHelp, nao_inscrever: XCircle };

const Pagina = ({ n }: { n: number | null }) =>
  n ? <span className="numeros whitespace-nowrap text-xs text-tinta-3">p. {n}</span> : <span className="whitespace-nowrap text-xs text-tinta-3">sem página</span>;

export function AnaliseCompleta({ analise, documentosGtm, hoje }: { analise: AnaliseSalva; documentosGtm: DocumentoEmpresa[]; hoje: string }) {
  const a = analise.conteudo;
  // Cada documento pedido no edital x o que a GTM tem cadastrado em Documentos e certidões.
  const cruzamentos = a.documentos.map((d) => cruzarDocumento(d.documento, documentosGtm, hoje).filter((c) => c.tipo !== "desconhecido"));
  const pendentes = cruzamentos.flat().filter((c) => c.tipo !== "tem").length;
  const requisitos = requisitosDaAnalise(a);
  const veredito = vereditoDaAnalise(a);
  const textoVeredito =
    veredito.tipo === "apto"
      ? "Pelos requisitos lidos, a GTM atende a todos."
      : veredito.tipo === "nao_apto"
        ? `Requisito eliminatório não atendido: ${veredito.motivos.join("; ")}.`
        : `${veredito.faltas.length} ${veredito.faltas.length === 1 ? "requisito pede" : "requisitos pedem"} conferência antes de inscrever.`;

  return (
    <div className="space-y-4">
      <Cartao className="animate-surgir">
        <CabecalhoCartao
          titulo="Recomendação"
          descricao={`${analise.exemplo ? "Exemplo sem IA" : "Análise com IA"} · ${dataHora(analise.criadoEm)} · pedida por ${analise.autor}${!analise.exemplo && analise.custoBRL ? ` · custo ${brl(analise.custoBRL)}` : ""}`}
          acao={
            <Etiqueta tom={TOM_DECISAO[a.recomendacao.decisao]} icone={ICONE_DECISAO[a.recomendacao.decisao]}>
              {NOME_DECISAO[a.recomendacao.decisao]}
            </Etiqueta>
          }
        />
        <div className="space-y-3 p-5 sm:p-6">
          <p className="text-[15px] leading-relaxed text-tinta">{a.recomendacao.texto}</p>
          <p className={cn("flex gap-2 text-sm", veredito.tipo === "nao_apto" ? "text-risco" : veredito.tipo === "apto" ? "text-ok" : "text-tinta-2")}>
            <Scale aria-hidden className="mt-0.5 size-4 shrink-0" />
            {textoVeredito}
          </p>
          {analise.exemplo && (
            <p className="text-xs text-tinta-3">É um exemplo montado da lista oficial, sem ler o PDF. Com a IA ligada, a análise lê o edital inteiro.</p>
          )}
        </div>
      </Cartao>

      <Cartao className="animate-surgir">
        <CabecalhoCartao titulo="O edital em resumo" />
        <dl className="space-y-4 p-5 text-sm sm:p-6">
          <p className="whitespace-pre-line text-[15px] leading-relaxed text-tinta-2">{a.resumo}</p>
          <Item rotulo="Objetivo">{a.objetivo}</Item>
          <Item rotulo="Quem pode participar">{a.publicoElegivel}</Item>
          <div className="grid gap-4 sm:grid-cols-2">
            <Item rotulo="Valor por proposta">{a.valores.porProjeto}</Item>
            <Item rotulo="Orçamento total">{a.valores.total}</Item>
            <Item rotulo="Contrapartida">{a.valores.contrapartida}</Item>
            <Item rotulo="Uso do recurso">{a.valores.usoDoRecurso}</Item>
          </div>
        </dl>
      </Cartao>

      <Cartao className="animate-surgir">
        <CabecalhoCartao titulo="Cronograma" descricao="Datas como estão no edital" />
        {a.cronograma.length === 0 ? (
          <Vazio>O edital não trouxe datas, ou elas não foram encontradas.</Vazio>
        ) : (
          <ol className="divide-y divide-areia">
            {a.cronograma.map((c, i) => (
              <li key={i} className="flex items-start justify-between gap-3 px-5 py-3 text-sm sm:px-6">
                <span>
                  <span className="font-medium text-tinta">{c.etapa}</span>
                  <span className="numeros block text-tinta-2">{c.dataIso ? data(c.dataIso) : c.data}</span>
                  {c.dataIso && c.data && !c.data.includes(data(c.dataIso)) && <span className="block text-xs text-tinta-3">{c.data}</span>}
                </span>
                <Pagina n={c.pagina} />
              </li>
            ))}
          </ol>
        )}
      </Cartao>

      {a.fases.length > 0 && (
        <Cartao className="animate-surgir">
          <CabecalhoCartao titulo="Fases da seleção" />
          <ol className="divide-y divide-areia">
            {a.fases.map((f, i) => (
              <li key={i} className="px-5 py-3 text-sm sm:px-6">
                <p className="flex flex-wrap items-center gap-2 font-medium text-tinta">
                  <span className="numeros text-tinta-3">{i + 1}.</span> {f.nome}
                  {f.eliminatoria && <Etiqueta tom="alerta" icone={AlertTriangle}>Eliminatória</Etiqueta>}
                </p>
                <p className="mt-0.5 text-tinta-2">{f.descricao}</p>
              </li>
            ))}
          </ol>
        </Cartao>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        <Cartao className="animate-surgir">
          <CabecalhoCartao titulo="Critérios de avaliação" />
          {a.criterios.length === 0 ? (
            <Vazio>Critérios não encontrados: conferir no edital.</Vazio>
          ) : (
            <ul className="divide-y divide-areia">
              {a.criterios.map((c, i) => (
                <li key={i} className="flex items-start justify-between gap-3 px-5 py-3 text-sm">
                  <span>
                    <span className="text-tinta">{c.criterio}</span>
                    <span className="numeros block font-medium text-tinta-2">{c.peso}</span>
                  </span>
                  <Pagina n={c.pagina} />
                </li>
              ))}
            </ul>
          )}
        </Cartao>
        <Cartao className="animate-surgir">
          <CabecalhoCartao
            titulo="Documentos exigidos"
            descricao={cruzamentos.some((c) => c.length) ? (pendentes ? `${pendentes} ${pendentes === 1 ? "pendente" : "pendentes"} na GTM` : "A GTM tem os que o Hub reconhece") : undefined}
            acao={<Link href="/empresa/documentos" className="inline-flex min-h-11 items-center text-sm font-medium text-azul-escuro hover:underline">Documentos da GTM</Link>}
          />
          {a.documentos.length === 0 ? (
            <Vazio>Lista de documentos não encontrada: conferir no edital.</Vazio>
          ) : (
            <ul className="divide-y divide-areia">
              {a.documentos.map((d, i) => (
                <li key={i} className="flex items-start justify-between gap-3 px-5 py-3 text-sm">
                  <span className="flex gap-2">
                    <FileText aria-hidden className="mt-0.5 size-4 shrink-0 text-tinta-3" />
                    <span>
                      <span className="text-tinta">{d.documento}</span>
                      <span className="block text-xs text-tinta-3">{d.quando}</span>
                      {cruzamentos[i]!.length > 0 && (
                        <span className="mt-1.5 flex flex-wrap gap-1.5">
                          {cruzamentos[i]!.map((c, j) => <EtiquetaCruzamento key={j} c={c} />)}
                        </span>
                      )}
                    </span>
                  </span>
                  <Pagina n={d.pagina} />
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      </div>

      <Cartao className="animate-surgir">
        <CabecalhoCartao titulo="Requisitos x perfil da GTM" descricao="Sem página e trecho do edital, a marcação fica em Verificar" />
        {requisitos.length === 0 ? (
          <Vazio>Nenhum requisito encontrado: conferir no edital.</Vazio>
        ) : (
          <ul className="divide-y divide-areia">
            {requisitos.map((r) => {
              const m = MARCACAO[r.marcacao];
              return (
                <li key={r.id} className="flex gap-3 px-5 py-3.5 text-sm sm:px-6">
                  <m.icone aria-hidden className={cn("mt-0.5 size-4 shrink-0", m.classe)} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className={cn("font-medium", m.classe)}>{m.nome}</span>
                      <span className="text-tinta">{r.texto}</span>
                      {r.eliminatorio && <Etiqueta tom="neutro">Eliminatório</Etiqueta>}
                    </p>
                    {r.trecho?.trim() && <blockquote className="mt-1.5 border-l-2 border-areia-2 pl-3 text-[13px] italic text-tinta-2">“{r.trecho}”</blockquote>}
                    {r.perfil && <p className="mt-1 text-xs text-tinta-3">Perfil: {r.perfil}</p>}
                  </div>
                  <Pagina n={r.pagina ?? null} />
                </li>
              );
            })}
          </ul>
        )}
      </Cartao>

      {a.pontosAtencao.length > 0 && (
        <Cartao className="animate-surgir">
          <CabecalhoCartao titulo="Pontos de atenção" />
          <ul className="space-y-2 p-5 text-sm sm:p-6">
            {a.pontosAtencao.map((p, i) => (
              <li key={i} className="flex gap-2 text-tinta-2">
                <ListChecks aria-hidden className="mt-0.5 size-4 shrink-0 text-alerta" />
                {p}
              </li>
            ))}
          </ul>
        </Cartao>
      )}
    </div>
  );
}

function Item({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium text-tinta-3">{rotulo}</dt>
      <dd className="mt-0.5 text-tinta">{children}</dd>
    </div>
  );
}

function EtiquetaCruzamento({ c }: { c: CruzamentoDocumento }) {
  if (c.tipo === "tem") return <Etiqueta tom="ok" icone={CheckCircle2}>A GTM tem{c.documento.validade ? ` · até ${data(c.documento.validade)}` : ""}</Etiqueta>;
  if (c.tipo === "vencido") return <Etiqueta tom="risco" icone={XCircle}>{c.documento.nome} vencida</Etiqueta>;
  if (c.tipo === "falta") return <Etiqueta tom="alerta" icone={AlertTriangle}>Falta: {c.nome}</Etiqueta>;
  return null;
}

const Vazio = ({ children }: { children: React.ReactNode }) => <p className="px-5 py-4 text-sm text-tinta-3 sm:px-6">{children}</p>;
