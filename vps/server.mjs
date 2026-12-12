// Servidor do funil "Recado do Papai Noel" para o VPS Hostinger (substitui as funções Netlify).
// Mesmas rotas /api/*, mesmos códigos de status e corpos de resposta.
// Dados no Supabase (tabelas recados, pedidos, cpf_index) usando a chave de serviço (nunca exposta ao navegador).
import express from 'express';
import QRCode from 'qrcode';
import { createHmac, timingSafeEqual, randomBytes } from 'node:crypto';
import { store } from './db.mjs';
export { store };

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '3mb' }));

export const recados = () => store('recados');
export const pedidos = () => store('pedidos');

export function json(res, obj, status = 200) {
  return res.status(status).set({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }).json(obj);
}

export async function lerCorpo(req) {
  try { return req.body; } catch (e) { return null; }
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
export const cpfIndex = () => store('cpf_index');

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

/* ── cliente da API de Sellers da Disrupty (Modo Seller) ── */
const DISRUPTY_BASE = (process.env.DISRUPTY_API_URL || 'https://api-sellers.disruptybr.app').replace(/\/+$/, '');

function chavesDisrupty() {
  const pub = process.env.DISRUPTY_PUBLIC_KEY, priv = process.env.DISRUPTY_PRIVATE_KEY;
  if (!pub || !priv) throw new Error('DISRUPTY_PUBLIC_KEY / DISRUPTY_PRIVATE_KEY não configuradas');
  return { 'x-api-public-key': pub, 'x-api-private-key': priv };
}

async function chamarDisrupty(metodo, caminho, corpo) {
  const r = await fetch(DISRUPTY_BASE + caminho, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...chavesDisrupty() },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  let j = null;
  try { j = await r.json(); } catch (e) { j = null; }
  return { status: r.status, ok: r.ok, json: j };
}

/** Cria a venda Pix. Devolve { ok, sale } ou { ok:false, status, erro }. */
export async function criarVendaPix(corpo) {
  const r = await chamarDisrupty('POST', '/api/sales', corpo);
  if (r.ok && r.json && r.json.sale) return { ok: true, sale: r.json.sale };
  return { ok: false, status: r.status, erro: r.json || {} };
}

/** Consulta a venda. Devolve o status da Disrupty (PENDENTE, PAGO, ...) ou null. */
export async function statusVenda(id) {
  const r = await chamarDisrupty('GET', '/api/sales/' + encodeURIComponent(id));
  if (r.ok && r.json && r.json.data && r.json.data.status) return String(r.json.data.status);
  return null;
}
