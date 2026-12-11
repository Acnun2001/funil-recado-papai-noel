// POST /api/meus-pedidos — busca por CPF: devolve os links de entrega dos pedidos do lead.
// Cada /api/pedido grava o CPF num índice (rápido). Pedidos anteriores ao índice são achados
// varrendo a loja de pedidos; ao achar, o CPF já fica indexado para as próximas buscas.
import { json, lerCorpo, cpfIndex, pedidos, lerPedido, lerRecado, codigoValido } from '../lib/util.mjs';

const LIMITE_VARREDURA = 500;

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'Método não permitido.' }, 405);
  const b = await lerCorpo(req);
  const cpf = String((b && b.cpf) || '').replace(/\D/g, '');
  if (cpf.length !== 11) return json({ ok: false, error: 'Digite os 11 números do seu CPF.' }, 400);

  let tokens = [];
  try {
    const idx = await cpfIndex().get(cpf, { type: 'json' });
    tokens = (idx && Array.isArray(idx.tokens) ? idx.tokens : []).filter(codigoValido);
  } catch (e) { console.error('meus-pedidos índice', e.message); }

  // Índice + varredura sempre: um pedido pode existir fora do índice (criado antes da indexação
  // ou com o CPF digitado diferente no checkout), então a varredura roda mesmo com índice preenchido.
  const porToken = new Map();
  (await Promise.all(tokens.map((t) => lerPedido(t).catch(() => null)))).filter(Boolean)
    .forEach((p) => porToken.set(p.token, p));

  try {
    const st = pedidos();
    const vistos = new Set(tokens);
    const candidatas = [];
    for await (const e of st.list({ prefix: '', paginate: false })) {
      if (!codigoValido(e.key) || vistos.has(e.key)) continue;
      candidatas.push(e.key);
      if (candidatas.length >= LIMITE_VARREDURA) break;
    }
    (await Promise.all(candidatas.map((t) => lerPedido(t).catch(() => null)))).filter(Boolean)
      .forEach((p) => porToken.set(p.token, p));
    // Indexa tudo deste CPF: a próxima busca sai direto do índice.
    const desteCpf = [...porToken.values()].filter((p) => String(p.cpf || '').replace(/\D/g, '') === cpf);
    if (desteCpf.length) {
      const idxSt = cpfIndex();
      const cur = (await idxSt.get(cpf, { type: 'json' }).catch(() => null)) || { tokens: [] };
      desteCpf.forEach((p) => { if (!cur.tokens.includes(p.token)) cur.tokens.push(p.token); });
      await idxSt.setJSON(cpf, cur).catch(() => {});
    }
  } catch (e) { console.error('meus-pedidos varredura', e.message); }

  const achados = [...porToken.values()];

  const links = [];
  const vistos = new Set();
  for (const p of achados) {
    if (vistos.has(p.r)) continue;
    vistos.add(p.r);
    const rec = await lerRecado(p.r).catch(() => null);
    if (!rec) continue;
    const nomes = (rec.criancas || []).map((c) => String(c.nome || '').split(' ')[0]).filter(Boolean);
    links.push({ r: rec.r, pago: p.status === 'pago', nomes, criadoEm: p.criadoEm || null });
  }
  if (!links.length) return json({ ok: false, error: 'Não encontramos nenhum pedido com este CPF. Confira os números ou chame o suporte.' }, 404);
  return json({ ok: true, links });
};

export const config = { path: '/api/meus-pedidos' };
