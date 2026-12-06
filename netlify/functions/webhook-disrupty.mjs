// POST /api/webhook/disrupty — aviso de venda da Disrupty (opcional: o quiz e a entrega já conferem sozinhos).
// A Disrupty não assina o webhook, então o aviso NÃO é confiado: só serve para conferir a venda direto na API.
// Cadastre na Disrupty (POST /api/webhook) a URL https://SEU-SITE/api/webhook/disrupty?t=SEGREDO
// e coloque o mesmo SEGREDO na variável WEBHOOK_SECRET do Netlify.
import { json, lerCorpo, pedidos, lerPedido, conferirPedido } from '../lib/util.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false }, 405);
  const segredo = process.env.WEBHOOK_SECRET;
  if (segredo && new URL(req.url).searchParams.get('t') !== segredo) return json({ ok: false }, 401);
  const b = await lerCorpo(req);
  if (!b || b.type !== 'TRANSACTION' || !b.id) return json({ ok: true });
  const idx = await pedidos().get('venda-' + String(b.id).replace(/\D/g, ''), { type: 'json' });
  if (!idx) return json({ ok: true });
  const p = await lerPedido(idx.token);
  if (p) { try { await conferirPedido(p); } catch (e) { console.error('webhook', e.message); return json({ ok: false }, 500); } }
  return json({ ok: true });
};

export const config = { path: '/api/webhook/disrupty' };
