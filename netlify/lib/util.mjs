// Utilidades das funções: respostas JSON, armazenamento (Netlify Blobs) e regras do recado.
import { getStore } from '@netlify/blobs';
import { randomBytes } from 'node:crypto';
import { statusVenda } from './disrupty.mjs';

export const recados = () => getStore({ name: 'recados', consistency: 'strong' });
export const pedidos = () => getStore({ name: 'pedidos', consistency: 'strong' });

export function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export async function lerCorpo(req) {
  try { return await req.json(); } catch (e) { return null; }
}

export const novoCodigo = () => randomBytes(12).toString('hex');   // 24 hex, o formato que as páginas esperam
export const codigoValido = (r) => typeof r === 'string' && /^[a-f0-9]{24}$/.test(r);

export async function lerRecado(r) {
  if (!codigoValido(r)) return null;
  return (await recados().get(r, { type: 'json' })) || null;
}
export const salvarRecado = (rec) => recados().setJSON(rec.r, rec);

export async function lerPedido(token) {
  if (!codigoValido(token)) return null;
  return (await pedidos().get(token, { type: 'json' })) || null;
}
export const salvarPedido = (p) => pedidos().setJSON(p.token, p);

/* ── índice CPF → pedidos: a página /entrega usa para achar os pedidos do lead ── */
export const cpfIndex = () => getStore({ name: 'cpf_index', consistency: 'strong' });

export async function indexarCpf(cpf, token) {
  const d = String(cpf || '').replace(/\D/g, '');
  if (d.length !== 11 || !codigoValido(token)) return;
  const st = cpfIndex();
  const cur = (await st.get(d, { type: 'json' }).catch(() => null)) || { tokens: [] };
  if (cur.tokens.includes(token)) return;
  cur.tokens.push(token);
  await st.setJSON(d, cur);
}

/* ── dados da criança: só os campos conhecidos, com tamanho limitado ── */
const txt = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const lista = (v, max) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').map((x) => x.slice(0, 40)).slice(0, max) : []);
const MAX_FOTO = 1500000;   // ~1,1 MB de JPEG em base64 (o quiz reduz a foto para 640 px)

export function limparFoto(f) {
  return typeof f === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(f) && f.length <= MAX_FOTO ? f : '';
}

export function limparCrianca(c) {
  if (!c || typeof c !== 'object') return null;
  const nome = txt(c.nome, 60);
  if (!nome) return null;
  const idade = parseInt(c.idade, 10);
  return {
    nome,
    genero: c.genero === 'f' ? 'f' : 'm',
    idade: idade >= 1 && idade <= 12 ? idade : null,
    conquistas: lista(c.conquistas, 6),
    presente: txt(c.presente, 80),
    brinquedo: txt(c.brinquedo, 40) || null,
    cor: txt(c.cor, 20) || null,
    presente_modo: c.presente_modo === 'surpresa' ? 'surpresa' : null,
    remetente: txt(c.remetente, 40) || null,
    combinado: txt(c.combinado, 40) || null,
    combinados: lista(c.combinados, 4),
  };
}

/* ── validação dos dados do comprador ── */
export function cpfValido(v) {
  const d = String(v || '').replace(/\D/g, '');
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dig = (n) => { let s = 0; for (let i = 0; i < n; i++) s += +d[i] * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dig(9) === +d[9] && dig(10) === +d[10];
}

/* ── pagamento confirmado: libera o recado ── */
const PAGO = 'PAGO', ABERTOS = ['PENDENTE', 'EM_PROCESSAMENTO'];

/** Pergunta à Disrupty como está a venda e, se pagou, libera o recado. Devolve 'pago' | 'pendente' | 'expirado' | 'cancelado'. */
export async function conferirPedido(p) {
  if (p.status === 'pago') return 'pago';
  const st = await statusVenda(p.saleId);
  if (st === PAGO) { await marcarPago(p); return 'pago'; }
  if (st && !ABERTOS.includes(st)) { p.status = 'cancelado'; p.statusDisrupty = st; await salvarPedido(p); return 'cancelado'; }
  // pendente (ou não deu para consultar agora): vale a validade do Pix
  if (p.pix && p.pix.expira && p.pix.expira * 1000 < Date.now() - 5 * 60000) return 'expirado';
  return 'pendente';
}

export async function marcarPago(p) {
  if (p.status !== 'pago') { p.status = 'pago'; p.pagoEm = new Date().toISOString(); await salvarPedido(p); }
  const rec = await lerRecado(p.r);
  if (!rec || rec.pago) return;
  rec.pago = true;
  rec.pagoEm = p.pagoEm;
  rec.plano = p.plano;
  rec.limite = p.qtd;
  rec.adicionais = p.adicionais;
  rec.criancas = [rec.criancas[0], ...(rec.extras || [])].filter(Boolean).slice(0, p.qtd);
  rec.email = p.email;
  await salvarRecado(rec);
}
