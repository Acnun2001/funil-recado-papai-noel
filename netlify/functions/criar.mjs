// POST /api/criar — guarda as respostas do quiz (1ª criança) e devolve o código do recado (r).
import { json, lerCorpo, novoCodigo, salvarRecado, limparCrianca, limparFoto } from '../lib/util.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'Método não permitido' }, 405);
  const b = await lerCorpo(req);
  if (!b || b.site) return json({ ok: false, error: 'Pedido inválido.' }, 400);   // "site" é o campo escondido anti-robô
  const c = limparCrianca(b.crianca);
  if (!c) return json({ ok: false, error: 'Falta o nome da criança.' }, 400);
  c.foto = limparFoto(b.foto);
  const r = novoCodigo();
  await salvarRecado({ r, versao: 2, criadoEm: new Date().toISOString(), criancas: [c], extras: [], corrigido: [], pago: false, plano: null, limite: 1, adicionais: [], pedidos: [], pedidoAtual: null });
  return json({ ok: true, r });
};

export const config = { path: '/api/criar' };
