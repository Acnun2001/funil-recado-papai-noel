// POST /api/meus-pedidos — busca por CPF: devolve os links de entrega dos pedidos do lead.
import { json, lerCorpo, cpfIndex, lerPedido, lerRecado, codigoValido } from '../lib/util.mjs';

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

  let achados = await Promise.all(tokens.map((t) => lerPedido(t).catch(() => null)));

  // Pedidos antigos, de antes do índice existir: varre o índice inteiro e confere o CPF de cada pedido.
  if (!achados.some(Boolean)) {
    try {
      const st = cpfIndex();
      const todos = [];
      for await (const e of st.list({ prefix: '', limit: 100 })) {
        const d = await st.get(e.key, { type: 'json' }).catch(() => null);
        if (d && Array.isArray(d.tokens)) todos.push(...d.tokens.filter(codigoValido));
        if (todos.length > 300) break;
      }
      const unicos = [...new Set(todos)];
      const todosPedidos = await Promise.all(unicos.map((t) => lerPedido(t).catch(() => null)));
      achados = todosPedidos.filter((p) => p && String(p.cpf || '').replace(/\D/g, '') === cpf);
    } catch (e) { console.error('meus-pedidos varredura', e.message); }
  }

  const links = [];
  for (const p of achados.filter(Boolean)) {
    const rec = await lerRecado(p.r).catch(() => null);
    if (!rec) continue;
    const nomes = (rec.criancas || []).map((c) => String(c.nome || '').split(' ')[0]).filter(Boolean);
    links.push({ r: rec.r, pago: p.status === 'pago', nomes, criadoEm: p.criadoEm || null });
  }
  if (!links.length) return json({ ok: false, error: 'Não encontramos nenhum pedido com este CPF. Confira os números ou chame o suporte.' }, 404);
  return json({ ok: true, links });
};

export const config = { path: '/api/meus-pedidos' };
