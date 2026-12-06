// GET /api/ver?r= — dados do recado para a página de entrega. As crianças só aparecem depois do pagamento.
import { json, lerRecado, lerPedido, conferirPedido } from '../lib/util.mjs';

export default async (req) => {
  const r = new URL(req.url).searchParams.get('r') || '';
  let rec = await lerRecado(r);
  if (!rec) return json({ ok: false });

  // Ainda não marcado como pago: confere na Disrupty (o cliente pode ter fechado o quiz antes da confirmação).
  if (!rec.pago && rec.pedidoAtual) {
    const p = await lerPedido(rec.pedidoAtual);
    if (p) {
      try { if ((await conferirPedido(p)) === 'pago') rec = await lerRecado(r); } catch (e) { console.error('ver', e.message); }
    }
  }
  if (!rec.pago) return json({ ok: true, pago: false, versao: 2, criancas: [] });

  return json({
    ok: true,
    pago: true,
    versao: 2,
    plano: rec.plano,
    limite: rec.limite || 1,
    adicionais: rec.adicionais || [],
    pedidos: rec.pedidos || [],
    criancas: (rec.criancas || []).map((c, i) => ({ ...c, tem_foto: !!c.foto, pode_corrigir: !(rec.corrigido || [])[i] })),
    mp4s: [],
    vencidos: [],
    irmaos: [],
  });
};

export const config = { path: '/api/ver' };
