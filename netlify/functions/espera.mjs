// POST /api/espera — guarda a 2ª e a 3ª criança antes do pagamento. Elas entram no recado quando o Pix é pago.
import { json, lerCorpo, lerRecado, salvarRecado, limparCrianca, limparFoto } from '../lib/util.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'Método não permitido' }, 405);
  const b = await lerCorpo(req);
  const rec = b && (await lerRecado(b.r));
  if (!rec) return json({ ok: false, error: 'Não achamos as respostas do quiz. Atualize a página.' });
  if (rec.pago) return json({ ok: true });
  const extras = (Array.isArray(b.criancas) ? b.criancas : []).slice(0, 2).map((x) => {
    const c = limparCrianca(x); if (c) c.foto = limparFoto(x && x.foto); return c;
  });
  if (extras.some((c) => !c)) return json({ ok: false, error: 'Falta o nome de uma das crianças.' });
  rec.extras = extras;
  await salvarRecado(rec);
  return json({ ok: true });
};

export const config = { path: '/api/espera' };
