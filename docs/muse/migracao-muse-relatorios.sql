-- Rode no SQL Editor do Neon, uma vez. Pode rodar de novo sem problema.

CREATE TABLE IF NOT EXISTS muse_relatorios (
  id BIGSERIAL PRIMARY KEY,
  data DATE NOT NULL,
  turno TEXT NOT NULL CHECK (turno IN ('manha', 'tarde')),
  tipo TEXT NOT NULL CHECK (tipo IN ('email', 'postagens', 'redes', 'anuncios', 'sugestoes')),
  resumo TEXT NOT NULL,
  itens JSONB NOT NULL DEFAULT '[]'::jsonb,
  lido BOOLEAN NOT NULL DEFAULT false,
  lido_por TEXT,                       -- e-mail do sócio que marcou como lido
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (data, turno, tipo)           -- impede relatório duplicado
);

-- Métricas numéricas do relatório (alcance, gasto, cliques...), para gráficos.
ALTER TABLE muse_relatorios ADD COLUMN IF NOT EXISTS metricas JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS muse_relatorios_data_idx ON muse_relatorios (data DESC, turno);

-- Consulta pronta para a tela do painel: relatórios de hoje, manhã antes da tarde.
-- SELECT * FROM muse_relatorios
--  WHERE data = CURRENT_DATE
--  ORDER BY turno = 'tarde', tipo;

-- Exemplo para gráfico: gasto diário em anúncios nos últimos 30 dias (relatório da tarde).
-- SELECT data, (metricas->>'gasto')::numeric AS gasto
--   FROM muse_relatorios
--  WHERE tipo = 'anuncios' AND turno = 'tarde' AND data >= CURRENT_DATE - 30
--  ORDER BY data;
