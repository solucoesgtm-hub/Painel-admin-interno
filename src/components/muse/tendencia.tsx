"use client";
// Gráfico de tendência de uma métrica da Muse ao longo dos últimos envios, com escolha da métrica.
import { useState } from "react";
import { AbasPeriodo, GraficoArea } from "@/components/graficos";

export function TendenciaMuse({
  pontos,
  metricas,
  titulo,
  cor,
}: {
  cor?: string;
  pontos: { rotulo: string; metricas: Record<string, number> }[];
  metricas: { chave: string; nome: string; reais: boolean }[];
  titulo: string;
}) {
  const [chave, setChave] = useState(metricas[0]?.chave ?? "");
  const escolhida = metricas.find((m) => m.chave === chave) ?? metricas[0];
  if (!escolhida || pontos.length < 2) return null;
  const dados = pontos.map((p) => ({ envio: p.rotulo, valor: p.metricas[escolhida.chave] ?? 0 }));
  return (
    <figure className="flex flex-col gap-3 rounded-xl bg-superficie-2/60 p-3 ring-1 ring-inset ring-areia sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <figcaption className="text-sm font-semibold text-tinta">{titulo}</figcaption>
        {metricas.length > 1 && (
          <div className="-mx-1 max-w-full overflow-x-auto px-1 rolagem-fina">
            <AbasPeriodo rotulo="Métrica do gráfico" opcoes={metricas.map((m) => ({ id: m.chave, nome: m.nome }))} valor={escolhida.chave} aoMudar={setChave} />
          </div>
        )}
      </div>
      <GraficoArea dados={dados} x="envio" principal={{ chave: "valor", nome: escolhida.nome }} formato={escolhida.reais ? "brl" : "num"} altura={190} cor={cor} />
    </figure>
  );
}
