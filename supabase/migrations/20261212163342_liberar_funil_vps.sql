/*
# Permitir acesso do usuário do VPS (funil_vps) às tabelas do funil

1. Contexto
- O servidor Node no VPS conecta ao Postgres com o papel dedicado `funil_vps` (somente servidor, nunca no navegador).
- As tabelas têm RLS ativo sem políticas; sem políticas, `funil_vps` veria zero linhas.

2. Segurança
- Polícias completas (SELECT/INSERT/UPDATE/DELETE) só para `funil_vps`, usando (true)/check (true):
  o papel já é restrito ao servidor e só tem GRANT nessas 3 tabelas.
- anon e authenticated continuam sem nenhuma política (navegador nunca acessa estas tabelas).
*/

DROP POLICY IF EXISTS "funil_vps_select" ON recados;
DROP POLICY IF EXISTS "funil_vps_insert" ON recados;
DROP POLICY IF EXISTS "funil_vps_update" ON recados;
DROP POLICY IF EXISTS "funil_vps_delete" ON recados;
CREATE POLICY "funil_vps_select" ON recados FOR SELECT TO funil_vps USING (true);
CREATE POLICY "funil_vps_insert" ON recados FOR INSERT TO funil_vps WITH CHECK (true);
CREATE POLICY "funil_vps_update" ON recados FOR UPDATE TO funil_vps USING (true) WITH CHECK (true);
CREATE POLICY "funil_vps_delete" ON recados FOR DELETE TO funil_vps USING (true);

DROP POLICY IF EXISTS "funil_vps_select" ON pedidos;
DROP POLICY IF EXISTS "funil_vps_insert" ON pedidos;
DROP POLICY IF EXISTS "funil_vps_update" ON pedidos;
DROP POLICY IF EXISTS "funil_vps_delete" ON pedidos;
CREATE POLICY "funil_vps_select" ON pedidos FOR SELECT TO funil_vps USING (true);
CREATE POLICY "funil_vps_insert" ON pedidos FOR INSERT TO funil_vps WITH CHECK (true);
CREATE POLICY "funil_vps_update" ON pedidos FOR UPDATE TO funil_vps USING (true) WITH CHECK (true);
CREATE POLICY "funil_vps_delete" ON pedidos FOR DELETE TO funil_vps USING (true);

DROP POLICY IF EXISTS "funil_vps_select" ON cpf_index;
DROP POLICY IF EXISTS "funil_vps_insert" ON cpf_index;
DROP POLICY IF EXISTS "funil_vps_update" ON cpf_index;
DROP POLICY IF EXISTS "funil_vps_delete" ON cpf_index;
CREATE POLICY "funil_vps_select" ON cpf_index FOR SELECT TO funil_vps USING (true);
CREATE POLICY "funil_vps_insert" ON cpf_index FOR INSERT TO funil_vps WITH CHECK (true);
CREATE POLICY "funil_vps_update" ON cpf_index FOR UPDATE TO funil_vps USING (true) WITH CHECK (true);
CREATE POLICY "funil_vps_delete" ON cpf_index FOR DELETE TO funil_vps USING (true);
