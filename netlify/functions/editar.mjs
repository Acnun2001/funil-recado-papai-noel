// POST /api/editar — na página de entrega: corrige uma criança (uma vez por criança) ou preenche uma vaga paga e vazia.
import { json, lerCorpo, lerRecado, salvarRecado, limparCrianca, limparFoto } from '../lib/util.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'Método não permitido' }, 405);
  const b = await lerCorpo(req);
  if (!b || b.site) return json({ ok: false, error: 'Pedido inválido.' });
  const rec = await lerRecado(b.r);
  if (!rec || !rec.pago) return json({ ok: false, error: 'Recado não encontrado ou ainda não pago.' });
  const i = parseInt(b.i, 10);
  if (!(i >= 0 && i < (rec.limite || 1))) return json({ ok: false, error: 'Criança inválida.' });
  const c = limparCrianca(b.crianca);
  if (!c) return json({ ok: false, error: 'Falta o nome da criança.', campos: { nome: 'Digite o nome da criança' } });

  rec.corrigido = rec.corrigido || [];
  const atual = rec.criancas[i];
  const fotoNova = limparFoto(b.foto);
  if (atual) {
    if (rec.corrigido[i]) return json({ ok: false, limite: true });
    c.foto = fotoNova || atual.foto || '';
    const { foto: f1, ...a } = atual, { foto: f2, ...n } = c;
    if (JSON.stringify(a) === JSON.stringify(n) && f1 === f2) return json({ ok: true, igual: true });
    rec.criancas[i] = c;
    rec.corrigido[i] = true;
  } else {
    if (i !== rec.criancas.length) return json({ ok: false, error: 'Preencha as crianças em ordem.' });
    c.foto = fotoNova;
    rec.criancas.push(c);   // preencher uma vaga vazia não gasta a correção
  }
  await salvarRecado(rec);
  return json({ ok: true });
};

export const config = { path: '/api/editar' };
