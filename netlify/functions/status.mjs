// GET /api/status/:token — o quiz pergunta a cada 3 s se o Pix foi pago.
import { json, lerPedido, conferirPedido } from '../lib/util.mjs';

export default async (req, context) => {
  const p = await lerPedido(context.params.token);
  if (!p) return json({ ok: false, error: 'Pedido não encontrado' }, 404);
  let status;
  try { status = await conferirPedido(p); } catch (e) { console.error('status', e.message); status = 'pendente'; }
  return json({ ok: true, status });
};

export const config = { path: '/api/status/:token' };
