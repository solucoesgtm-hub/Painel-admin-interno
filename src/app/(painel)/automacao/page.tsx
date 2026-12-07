import type { Metadata } from "next";
import Link from "next/link";
import { Bot, Inbox, Lightbulb, Mail, Megaphone, type LucideIcon } from "lucide-react";
import { BotaoLink, CabecalhoCartao, CabecalhoPagina, Cartao, EstadoVazio, Etiqueta, Medidor, Metrica, Tabela, Td, Th, Tr } from "@/components/ui/base";
import { lerAgentes, lerPendencias, type Agente } from "@/lib/automacao";
import { brl, dataHora } from "@/lib/formato";
import { exigirSocio } from "@/lib/sessao";

export const metadata: Metadata = { title: "Automação" };
export const dynamic = "force-dynamic";

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export default async function Automacao() {
  await exigirSocio();
  const [pendencias, { agentes, ia }] = await Promise.all([lerPendencias(), lerAgentes()]);
  const rotinas = agentes.filter((a) => a.quem !== "Claude");
  const emDia = rotinas.filter((a) => a.situacao.tom === "ok").length;
  const custoIa = agentes.reduce((s, a) => s + (a.custoMes ?? 0), 0);

  const grupos: { id: string; icone: LucideIcon; titulo: string; itens: string[]; href: string; acao: string }[] = [
    { id: "sugestoes", icone: Lightbulb, titulo: plural(pendencias.sugestoes.length, "sugestão de post para revisar", "sugestões de post para revisar"), itens: pendencias.sugestoes.map((s) => s.item.titulo), href: "/posts", acao: "Revisar" },
    { id: "campanhas", icone: Megaphone, titulo: plural(pendencias.campanhas.length, "campanha aguardando aprovação", "campanhas aguardando aprovação"), itens: pendencias.campanhas.map((c) => c.titulo), href: "/muse", acao: "Ver campanha" },
    { id: "emails", icone: Mail, titulo: plural(pendencias.emails.length, "e-mail de prioridade alta", "e-mails de prioridade alta"), itens: pendencias.emails.map((e) => e.titulo), href: "/email", acao: "Responder" },
  ].filter((g) => g.itens.length > 0);

  return (
    <>
      <CabecalhoPagina
        titulo="Automação"
        descricao="O que roda sozinho no painel (Muse AI e a busca de editais), os usos do Claude e o que espera a decisão de um sócio. Nada sai do sistema sem aprovação."
      />

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <Metrica rotulo="Esperando um sócio" valor={pendencias.total} icone={Inbox} tom={pendencias.total > 0 ? "azul" : "neutro"} />
        <Metrica rotulo="Rotinas em dia" valor={`${emDia} de ${rotinas.length}`} icone={Bot} tom={emDia === rotinas.length ? "ok" : "alerta"} />
        <Metrica
          rotulo="Custo de IA no mês"
          valor={brl(ia.tipo === "ligada" ? ia.gastoMes : custoIa)}
          detalhe={ia.tipo === "ligada" ? `Teto de ${brl(ia.teto)}` : "IA em modo exemplo, sem custo"}
        >
          {ia.tipo === "ligada" && (
            <div className="mt-2">
              <Medidor valor={ia.teto > 0 ? ia.gastoMes / ia.teto : 0} rotulo="Uso do teto mensal da IA" tom={ia.teto > 0 && ia.gastoMes / ia.teto >= 0.8 ? "alerta" : "azul"} />
            </div>
          )}
        </Metrica>
      </div>

      <Cartao className="animate-surgir">
        <CabecalhoCartao titulo="Esperando um sócio" descricao={pendencias.total ? "Itens que a Muse preparou e só seguem com uma decisão sua" : "Nada esperando decisão"} />
        {grupos.length === 0 ? (
          <EstadoVazio icone={Inbox} titulo="Tudo decidido" texto="Sugestões de post, campanhas para aprovar e e-mails urgentes aparecem aqui quando a Muse enviar." />
        ) : (
          <ul className="divide-y divide-areia">
            {grupos.map((g) => (
              <li key={g.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-azul-suave text-azul-escuro">
                  <g.icone aria-hidden className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold">{g.titulo}</h3>
                  <p className="truncate text-sm text-tinta-3">{g.itens.slice(0, 3).join(" · ")}</p>
                </div>
                <BotaoLink href={g.href} className="min-h-11 shrink-0">{g.acao}</BotaoLink>
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      <Cartao className="mt-4 animate-surgir escala-3">
        <CabecalhoCartao titulo="Rotinas e agentes" descricao="A Muse e a busca de editais rodam sozinhas; o Claude só quando um sócio aperta o botão." />
        <Tabela rotulo="Rotinas e agentes">
          <thead>
            <tr>
              <Th>Rotina</Th>
              <Th>Quem faz</Th>
              <Th>Quando roda</Th>
              <Th>Situação</Th>
              <Th>Última execução</Th>
              <Th className="text-right">Custo no mês</Th>
            </tr>
          </thead>
          <tbody>
            {agentes.map((a) => (
              <LinhaAgente key={a.id} a={a} />
            ))}
          </tbody>
        </Tabela>
      </Cartao>
    </>
  );
}

function LinhaAgente({ a }: { a: Agente }) {
  return (
    <Tr>
      <Td>
        <Link href={a.href} className="font-medium hover:underline">{a.nome}</Link>
        {a.detalhe && <p className="text-xs text-tinta-3">{a.detalhe}</p>}
      </Td>
      <Td className="text-[13px] text-tinta-2">{a.quem}</Td>
      <Td className="text-[13px] text-tinta-2">{a.quando}</Td>
      <Td><Etiqueta tom={a.situacao.tom}>{a.situacao.texto}</Etiqueta></Td>
      <Td className="numeros text-[13px] text-tinta-2">{a.ultima ? dataHora(a.ultima) : "—"}</Td>
      <Td className="numeros text-right text-[13px] text-tinta-2">{a.custoMes === null ? "Sem custo" : brl(a.custoMes)}</Td>
    </Tr>
  );
}
