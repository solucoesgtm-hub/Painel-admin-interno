-- Rode no SQL Editor do Neon, uma vez, antes do deploy da rota.
-- Pode rodar de novo sem problema: tudo usa IF NOT EXISTS.

-- 1. Tabela de posts (só cria se ainda não existir).
CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  perfil TEXT NOT NULL,            -- ex.: 'voce' ou 'mae'
  rede TEXT NOT NULL,              -- 'facebook' ou 'instagram'
  destino TEXT NOT NULL,           -- grupo, página ou @ do Instagram
  grupo TEXT,
  texto TEXT NOT NULL,
  midia_url TEXT,
  tipo_midia TEXT,                 -- 'imagem', 'video' ou 'carrossel'
  turno TEXT,                      -- 'manha' ou 'tarde'
  data DATE,
  status TEXT NOT NULL DEFAULT 'pending',
  post_url TEXT,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Coluna para guardar o motivo quando a publicação falha.
ALTER TABLE posts ADD COLUMN IF NOT EXISTS erro TEXT;

-- 3. Só aceita os três status conhecidos.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'posts_status_valido') THEN
    ALTER TABLE posts ADD CONSTRAINT posts_status_valido
      CHECK (status IN ('pending', 'published', 'failed'));
  END IF;
END $$;

-- 4. Índice para a listagem de pendentes ficar rápida.
CREATE INDEX IF NOT EXISTS posts_pendentes_idx ON posts (status, data);

-- 5. Registro de tudo que a Muse alterou (quem, o quê, quando).
CREATE TABLE IF NOT EXISTS muse_log (
  id BIGSERIAL PRIMARY KEY,
  post_id TEXT NOT NULL,
  status TEXT NOT NULL,
  post_url TEXT,
  erro TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
