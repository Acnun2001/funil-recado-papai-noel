/*
# Criar tabelas do funil (recados, pedidos, cpf_index)

1. Contexto
- O site "Recado do Papai Noel" usava Netlify Blobs (3 stores: `recados`, `pedidos`, `cpf_index`).
- Com a migração para VPS próprio, o servidor Node (Express) no VPS passa a ler/escrever
  estas tabelas usando a SERVICE ROLE KEY (chave de serviço, nunca exposta ao navegador).

2. Novas tabelas
- `recados`: chave = código do recado `r` (24 hex); `data` = documento JSON completo do recado
  (crianças, pagamento, plano, antecipação etc.).
- `pedidos`: chave = token do pedido (24 hex) OU `venda-<id da venda Disrupty>`; `data` = documento
  JSON do pedido (ou o ponteiro `{token}` do índice de vendas).
- `cpf_index`: chave = CPF (11 dígitos); `data` = `{ tokens: [...] }`.

3. Segurança
- RLS habilitado em todas, SEM políticas para anon/authenticated: o navegador nunca acessa
  estas tabelas diretamente. Somente o servidor no VPS (service_role) lê e escreve.
- GRANT de SELECT/INSERT/UPDATE/DELETE apenas para `service_role`.
- Índice em `pedidos((data->>'cpf'))` para a busca por CPF ser rápida.
*/

CREATE TABLE IF NOT EXISTS recados (
  chave text PRIMARY KEY,
  data jsonb NOT NULL,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pedidos (
  chave text PRIMARY KEY,
  data jsonb NOT NULL,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cpf_index (
  chave text PRIMARY KEY,
  data jsonb NOT NULL,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pedidos_cpf ON pedidos ((data->>'cpf'));

ALTER TABLE recados ENABLE ROW LEVEL SECURITY;
ALTER TABLE pedidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE cpf_index ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON recados TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON pedidos TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON cpf_index TO service_role;
