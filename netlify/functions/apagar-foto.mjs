// POST /api/apagar-foto — a pessoa apaga a foto da criança (o vídeo passa a mostrar a estrela).
import { json, lerCorpo, lerRecado, salvarRecado } from '../lib/util.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'Método não permitido' }, 405);
  const b = await lerCorpo(req);
  if (!b || b.confirmo !== true) return json({ ok: false, error: 'Confirme para apagar.' });
  const rec = await lerRecado(b.r);
  const i = parseInt(b.i, 10);
  if (!rec || !rec.pago || !rec.criancas[i]) return json({ ok: false, error: 'Recado não encontrado.' });
  rec.criancas[i].foto = '';
  await salvarRecado(rec);
  return json({ ok: true });
};

export const config = { path: '/api/apagar-foto' };
