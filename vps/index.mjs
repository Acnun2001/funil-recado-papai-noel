// Servidor HTTP do funil "Recado do Papai Noel" (rotas /api/*) para o VPS.
import express from 'express';
import QRCode from 'qrcode';
import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  json, lerCorpo, novoCodigo, codigoValido, lerRecado, salvarRecado, lerPedido, salvarPedido,
  pedidos, cpfIndex, cpfValido, conferirPedido, indexarCpf, limparCrianca, limparFoto,
  criarVendaPix, statusVenda, store,
} from './server.mjs';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '3mb' }));

// ───────────────────────────────────────────────────────────────
// POST /api/criar — guarda as respostas do quiz (1ª criança) e devolve o código do recado (r).
app.post('/api/criar', async (req, res) => {
  const b = req.body;
  if (!b || b.site) return json(res, { ok: false, error: 'Pedido inválido.' }, 400);   // "site" é o campo escondido anti-robô
  const c = limparCrianca(b.crianca);
  if (!c) return json(res, { ok: false, error: 'Falta o nome da criança.' }, 400);
  c.foto = limparFoto(b.foto);
  const r = novoCodigo();
  await salvarRecado({ r, versao: 2, criadoEm: new Date().toISOString(), criancas: [c], extras: [], corrigido: [], pago: false, plano: null, limite: 1, adicionais: [], pedidos: [], pedidoAtual: null });
  return json(res, { ok: true, r });
});

// ───────────────────────────────────────────────────────────────
// POST /api/espera — guarda a 2ª e a 3ª criança antes do pagamento.
app.post('/api/espera', async (req, res) => {
  const b = req.body;
  const rec = b && (await lerRecado(b.r));
  if (!rec) return json(res, { ok: false, error: 'Não achamos as respostas do quiz. Atualize a página.' });
  if (rec.pago) return json(res, { ok: true });
  const extras = (Array.isArray(b.criancas) ? b.criancas : []).slice(0, 2).map((x) => {
    const c = limparCrianca(x); if (c) c.foto = limparFoto(x && x.foto); return c;
  });
  if (extras.some((c) => !c)) return json(res, { ok: false, error: 'Falta o nome de uma das crianças.' });
  rec.extras = extras;
  await salvarRecado(rec);
  return json(res, { ok: true });
});

// ───────────────────────────────────────────────────────────────
// GET /api/oferta/:codigo — preço e adicionais de uma oferta, no formato que o quiz lê.
import { PRODUTO, PIX_EXPIRA_MIN, TAXA_PIX, OFERTAS, PRODUTO_DISRUPTY, offerIdDisrupty, adicionaisDe, adicional } from './config-vps.mjs';

app.get('/api/oferta/:codigo', (req, res) => {
  const codigo = req.params.codigo, of = OFERTAS[codigo];
  if (!of || !Object.prototype.hasOwnProperty.call(OFERTAS, codigo)) return json(res, { ok: false, error: 'Oferta não encontrada' }, 404);
  return json(res, {
    ok: true, codigo, produto: PRODUTO, preco: of.preco, preco_original: of.preco_original,
    pedir_cpf: true, pix_expira_min: PIX_EXPIRA_MIN, taxa: TAXA_PIX,
    taxa_titulo: 'Taxa da plataforma de pagamento', gateway: 'disrupty', bumps: adicionaisDe(of), ft: 'disrupty',
  });
});

// ───────────────────────────────────────────────────────────────
// POST /api/pedido — cria a venda Pix na Disrupty e devolve o Pix para o quiz mostrar.
const UTMS = { utm_source: 'utmSource', utm_medium: 'utmMedium', utm_campaign: 'utmCampaign', utm_content: 'utmContent', utm_term: 'utmTerm' };
const reais = (centavos) => Math.round(centavos) / 100;
const txt = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

app.post('/api/pedido', async (req, res) => {
  const b = req.body;
  if (!b) return json(res, { ok: false, error: 'Pedido inválido.' }, 400);
  if (b.site) return json(res, { ok: false, error: 'Pedido inválido.' }, 400);

  const of = OFERTAS[b.oferta] && Object.prototype.hasOwnProperty.call(OFERTAS, b.oferta) ? OFERTAS[b.oferta] : null;
  if (!of) return json(res, { ok: false, error: 'Oferta inválida. Atualize a página.' }, 400);
  if (!codigoValido(b.rc)) return json(res, { ok: false, error: 'Não achamos as respostas do quiz. Atualize a página.' }, 400);
  const rec = await lerRecado(b.rc);
  if (!rec) return json(res, { ok: false, error: 'Não achamos as respostas do quiz. Atualize a página.' }, 400);

  const nome = txt(b.nome, 120), email = txt(b.email, 160).toLowerCase(), tel = String(b.telefone || '').replace(/\D/g, '').slice(-11), cpf = String(b.cpf || '').replace(/\D/g, '');
  const campos = {};
  if (nome.split(/\s+/).length < 2) campos.nome = 'Digite seu nome e sobrenome';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) campos.email = 'Digite um e-mail válido';
  if (tel.length < 10) campos.telefone = 'Digite o WhatsApp com DDD';
  if (!cpfValido(cpf)) campos.cpf = 'Digite um CPF válido (é exigido para gerar o Pix)';
  if (Object.keys(campos).length) return json(res, { ok: false, error: 'Confira os dados destacados.', campos });

  const ids = [...new Set((Array.isArray(b.bumps) ? b.bumps : []).map(Number))].filter((id) => of.adicionais[id] && adicional(id) && adicional(id).ativo);
  const temKid2 = ids.includes(41), temKid3 = ids.includes(54);
  const usados = ids.filter((id) => id !== 54 || temKid2);
  const qtd = 1 + (temKid2 ? 1 : 0) + (temKid2 && temKid3 ? 1 : 0);
  const items = [{ title: PRODUTO_DISRUPTY.nome, unitPrice: reais(of.preco), quantity: 1, productId: PRODUTO_DISRUPTY.id }];
  usados.forEach((id) => items.push({ title: adicional(id).titulo, unitPrice: reais(of.adicionais[id][0]), quantity: 1 }));
  const totalCentavos = of.preco + usados.reduce((s, id) => s + of.adicionais[id][0], 0);
  const adicionais = usados.map((id) => adicional(id).tipo).filter((t) => !/^crianca/.test(t));
  const assinatura = JSON.stringify([b.oferta, [...usados].sort(), email, cpf]);

  // Mesmo pedido de novo (rede caiu, toque duplo): devolve o MESMO Pix, nunca cobra duas vezes.
  if (rec.pedidoAtual) {
    const ant = await lerPedido(rec.pedidoAtual);
    if (ant) {
      const st = await conferirPedido(ant);
      if (st === 'pago') return json(res, { ok: true, pago: true, token: ant.token });
      if (st === 'pendente' && ant.assinatura === assinatura && ant.pix && ant.pix.expira * 1000 > Date.now() + 60000)
        return json(res, { ok: true, token: ant.token, total: ant.total, pix: ant.pix });
    }
  }

  const token = novoCodigo();
  const q = req.query;
  const corpo = {
    amount: reais(totalCentavos),
    paymentMethod: 'PIX',
    customer: { name: nome, email, document: cpf, phone: tel },
    items,
    externalId: token,
    metadata: { recado: rec.r, oferta: b.oferta, plano: of.titulo },
    productId: PRODUTO_DISRUPTY.id,
  };
  const offerId = offerIdDisrupty(of);
  if (offerId) corpo.offerId = offerId;
  Object.keys(UTMS).forEach((k) => { const v = txt(b[k] || q.get(k), 200); if (v) corpo[UTMS[k]] = v; });
  const src = txt(b.src, 100); if (src) corpo.src = src;
  const sck = txt(b.sck, 100); if (sck) corpo.sck = sck;

  let r;
  try { r = await criarVendaPix(corpo); } catch (e) {
    console.error('Disrupty indisponível:', e.message);
    return json(res, { ok: false, error: 'Não conseguimos gerar o Pix agora. Tente de novo em instantes.' });
  }
  if (!r.ok) {
    const e = r.erro || {}, motivo = e.details && e.details.reason;
    console.error('Disrupty recusou a venda', r.status, JSON.stringify(e).slice(0, 500));
    const porMotivo = { CUSTOMER_DOCUMENT_INVALID: ['cpf', 'CPF não aceito. Confira os números.'], CUSTOMER_EMAIL_INVALID: ['email', 'E-mail não aceito. Confira.'], CUSTOMER_PHONE_INVALID: ['telefone', 'WhatsApp não aceito. Confira o DDD e o número.'] };
    if (porMotivo[motivo]) return json(res, { ok: false, error: 'Confira os dados destacados.', campos: { [porMotivo[motivo][0]]: porMotivo[motivo][1] } });
    return json(res, { ok: false, error: 'Não conseguimos gerar o Pix agora. Tente de novo em instantes.' });
  }

  const sale = r.sale, px = (sale.payment && sale.payment.pix) || {};
  if (!px.key) {
    console.error('Venda sem copia e cola', sale.id);
    return json(res, { ok: false, error: 'Não conseguimos gerar o Pix agora. Tente de novo em instantes.' });
  }
  let base64 = typeof px.qrCodeBase64 === 'string' ? px.qrCodeBase64.replace(/^data:image\/\w+;base64,/, '') : '';
  if (!base64) base64 = (await QRCode.toDataURL(px.key, { margin: 1, width: 360 })).split(',')[1];
  const expiraMs = Date.parse(px.expiresAt || '') || Date.now() + PIX_EXPIRA_MIN * 60000;
  const pix = { qr_code: px.key, qr_base64: base64, expira: Math.floor(expiraMs / 1000) };

  const p = {
    token, r: rec.r, saleId: sale.id, oferta: b.oferta, plano: of.plano, qtd, bumps: usados, adicionais,
    total: sale.totalAmount || totalCentavos + TAXA_PIX, pix, status: 'pendente', assinatura,
    email, nome, cpf, telefone: tel, criadoEm: new Date().toISOString(),
  };
  await salvarPedido(p);
  await store('pedidos').setJSON('venda-' + sale.id, { token });
  await indexarCpf(cpf, token);
  rec.pedidoAtual = token;
  rec.pedidos = [...(rec.pedidos || []), String(sale.id)].slice(-10);
  await salvarRecado(rec);

  return json(res, { ok: true, token, total: p.total, pix });
});

// ───────────────────────────────────────────────────────────────
// GET /api/status/:token — o quiz pergunta a cada 3 s se o Pix foi pago.
app.get('/api/status/:token', async (req, res) => {
  const p = await lerPedido(req.params.token);
  if (!p) return json(res, { ok: false, error: 'Pedido não encontrado' }, 404);
  let status;
  try { status = await conferirPedido(p); } catch (e) { console.error('status', e.message); status = 'pendente'; }
  return json(res, { ok: true, status });
});

// ───────────────────────────────────────────────────────────────
// GET /api/ver?r= — dados do recado para a página de entrega. As crianças só aparecem depois do pagamento.
app.get('/api/ver', async (req, res) => {
  const r = req.query.r || '';
  let rec = await lerRecado(r);
  if (!rec) return json(res, { ok: false });

  if (!rec.pago && rec.pedidoAtual) {
    const p = await lerPedido(rec.pedidoAtual);
    if (p) {
      try { if ((await conferirPedido(p)) === 'pago') rec = await lerRecado(r); } catch (e) { console.error('ver', e.message); }
    }
  }
  if (!rec.pago) return json(res, { ok: true, pago: false, versao: 2, criancas: [] });

  let antecipado = true;
  if (!rec.antecipacao || rec.antecipacao.status !== 'pago') {
    const base = rec.pagoEm ? Date.parse(rec.pagoEm) : Date.now();
    antecipado = Date.now() - base >= 24 * 3600 * 1000;
  }
  return json(res, {
    ok: true, pago: true, antecipado, versao: 2, plano: rec.plano, limite: rec.limite || 1,
    adicionais: rec.adicionais || [], pedidos: rec.pedidos || [],
    espera_fim: antecipado ? null : (rec.pagoEm ? Date.parse(rec.pagoEm) + 24 * 3600 * 1000 : null),
    criancas: (rec.criancas || []).map((c, i) => ({ ...c, tem_foto: !!c.foto, pode_corrigir: !(rec.corrigido || [])[i] })),
    mp4s: [], vencidos: [], irmaos: [],
  });
});

// ───────────────────────────────────────────────────────────────
// POST /api/editar — corrige uma criança (uma vez por criança) ou preenche uma vaga paga e vazia.
app.post('/api/editar', async (req, res) => {
  const b = req.body;
  if (!b || b.site) return json(res, { ok: false, error: 'Pedido inválido.' });
  const rec = await lerRecado(b.r);
  if (!rec || !rec.pago) return json(res, { ok: false, error: 'Recado não encontrado ou ainda não pago.' });
  const i = parseInt(b.i, 10);
  if (!(i >= 0 && i < (rec.limite || 1))) return json(res, { ok: false, error: 'Criança inválida.' });
  const c = limparCrianca(b.crianca);
  if (!c) return json(res, { ok: false, error: 'Falta o nome da criança.', campos: { nome: 'Digite o nome da criança' } });

  rec.corrigido = rec.corrigido || [];
  const atual = rec.criancas[i];
  const fotoNova = limparFoto(b.foto);
  if (atual) {
    if (rec.corrigido[i]) return json(res, { ok: false, limite: true });
    c.foto = fotoNova || atual.foto || '';
    const { foto: f1, ...a } = atual, { foto: f2, ...n } = c;
    if (JSON.stringify(a) === JSON.stringify(n) && f1 === f2) return json(res, { ok: true, igual: true });
    rec.criancas[i] = c;
    rec.corrigido[i] = true;
  } else {
    if (i !== rec.criancas.length) return json(res, { ok: false, error: 'Preencha as crianças em ordem.' });
    c.foto = fotoNova;
    rec.criancas.push(c);
  }
  await salvarRecado(rec);
  return json(res, { ok: true });
});

// ───────────────────────────────────────────────────────────────
// POST /api/apagar-foto — a pessoa apaga a foto da criança.
app.post('/api/apagar-foto', async (req, res) => {
  const b = req.body;
  if (!b || b.confirmo !== true) return json(res, { ok: false, error: 'Confirme para apagar.' });
  const rec = await lerRecado(b.r);
  const i = parseInt(b.i, 10);
  if (!rec || !rec.pago || !rec.criancas[i]) return json(res, { ok: false, error: 'Recado não encontrado.' });
  rec.criancas[i].foto = '';
  await salvarRecado(rec);
  return json(res, { ok: true });
});

// ───────────────────────────────────────────────────────────────
// POST /api/meus-pedidos — busca por CPF: devolve os links de entrega dos pedidos do lead.
const LIMITE_VARREDURA = 500;

app.post('/api/meus-pedidos', async (req, res) => {
  const b = req.body;
  const cpf = String((b && b.cpf) || '').replace(/\D/g, '');
  if (cpf.length !== 11) return json(res, { ok: false, error: 'Digite os 11 números do seu CPF.' }, 400);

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
    const st = store('pedidos');
    const vistos = new Set(tokens);
    const candidatas = [];
    for await (const e of st.list({ prefix: '' })) {
      if (!codigoValido(e.key) || vistos.has(e.key)) continue;
      candidatas.push(e.key);
      if (candidatas.length >= LIMITE_VARREDURA) break;
    }
    (await Promise.all(candidatas.map((t) => lerPedido(t).catch(() => null)))).filter(Boolean)
      .forEach((p) => porToken.set(p.token, p));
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
  if (!links.length) return json(res, { ok: false, error: 'Não encontramos nenhum pedido com este CPF. Confira os números ou chame o suporte.' }, 404);
  return json(res, { ok: true, links });
});

// ───────────────────────────────────────────────────────────────
// POST /api/pix — Pix do upsell (Flagra do Noel).
const API_UPSELL = 'https://api-sellers.disruptybr.app';
const TITULO_UPSELL = 'Flagra do Noel - Noel entrando na sua casa';
const PRODUTO_UPSELL_ID = 11234;
const OFERTA_UPSELL_ID = 27649;
const TRACK = { utm_source: 'utmSource', utm_medium: 'utmMedium', utm_campaign: 'utmCampaign', utm_content: 'utmContent', utm_term: 'utmTerm', src: 'src', sck: 'sck' };

const assinar = (id) => createHmac('sha256', process.env.DISRUPTY_PRIVATE_KEY).update(`venda:${id}`).digest('hex').slice(0, 32);
const dig = (v) => String(v ?? '').replace(/\D/g, '');
const txtLongo = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

function cpfValidoPix(c) {
  if (c.length === 14) return true; // CNPJ
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  for (let t = 9; t < 11; t++) {
    let s = 0;
    for (let i = 0; i < t; i++) s += +c[i] * (t + 1 - i);
    if (((s * 10) % 11) % 10 !== +c[t]) return false;
  }
  return true;
}

app.post('/api/pix', async (req, res) => {
  const pub = process.env.DISRUPTY_PUBLIC_KEY, priv = process.env.DISRUPTY_PRIVATE_KEY;
  if (!pub || !priv) return json(res, { error: 'Pagamento ainda não configurado. Avise o suporte.' }, 500);

  const b = req.body;
  if (!b) return json(res, { error: 'Dados inválidos.' }, 400);

  const name = txtLongo(b.name, 100);
  const email = txtLongo(b.email, 150).toLowerCase();
  let phone = dig(b.phone);
  if (phone.length >= 12 && phone.startsWith('55')) phone = phone.slice(2);
  const document = dig(b.document);

  if (name.length < 3) return json(res, { error: 'Digite seu nome completo.' }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json(res, { error: 'Confira o e-mail.' }, 400);
  if (!cpfValidoPix(document)) return json(res, { error: 'CPF inválido. Confira os números.' }, 400);

  const desconto = b.oferta === 'desconto';
  const preco = Math.round(Number(desconto ? (process.env.DOWNSELL_PRECO || '4.90') : (process.env.UPSELL_PRECO || '7.90')) * 100) / 100;
  const venda = {
    amount: preco,
    paymentMethod: 'PIX',
    customer: { name, email, document, ...(phone.length >= 10 ? { phone } : {}) },
    items: [{ title: desconto ? `${TITULO_UPSELL} (desconto)` : TITULO_UPSELL, unitPrice: preco, quantity: 1, productId: PRODUTO_UPSELL_ID }],
    productId: PRODUTO_UPSELL_ID,
    externalId: `${desconto ? 'downsell' : 'upsell'}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    metadata: { origem: desconto ? 'downsell-noel-entrando' : 'upsell-noel-entrando' },
  };
  const offerId = parseInt((desconto ? process.env.DISRUPTY_OFFER_ID_DESCONTO : '') || process.env.DISRUPTY_OFFER_ID || OFERTA_UPSELL_ID, 10);
  if (offerId > 0) venda.offerId = offerId;
  const tracking = b.tracking && typeof b.tracking === 'object' ? b.tracking : {};
  for (const [de, para] of Object.entries(TRACK)) {
    if (tracking[de]) venda[para] = txtLongo(tracking[de], 200);
  }

  let resp, d;
  try {
    resp = await fetch(`${API_UPSELL}/api/sales`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-public-key': pub, 'x-api-private-key': priv },
      body: JSON.stringify(venda),
    });
    d = await resp.json().catch(() => ({}));
  } catch (e) {
    console.error('Disrupty indisponível', e);
    return json(res, { error: 'Não conseguimos falar com o banco agora. Tente de novo em instantes.' }, 502);
  }

  if (!resp.ok || !d?.sale?.payment?.pix?.key) {
    console.error('Disrupty recusou a venda', resp.status, JSON.stringify(d));
    const MOTIVOS = { CUSTOMER_DOCUMENT_INVALID: 'CPF recusado pelo banco. Confira os números.', CUSTOMER_PHONE_INVALID: 'WhatsApp inválido. Confira o número com DDD.', CUSTOMER_EMAIL_INVALID: 'E-mail inválido. Confira o endereço.' };
    const motivo = MOTIVOS[d?.details?.reason];
    if (motivo) return json(res, { error: motivo }, 400);
    if (resp.status === 401) return json(res, { error: 'Pagamento mal configurado (chaves). Avise o suporte.' }, 500);
    return json(res, { error: 'Não foi possível gerar o Pix. Confira seus dados e tente de novo.' }, 502);
  }

  const s = d.sale;
  return json(res, {
    id: s.id,
    token: assinar(s.id),
    status: s.status,
    totalCents: s.totalAmount ?? s.amount,
    pix: { key: s.payment.pix.key, qr: s.payment.pix.qrCodeBase64 || '', expiresAt: s.payment.pix.expiresAt || null },
  });
});

// ───────────────────────────────────────────────────────────────
// GET /api/pix-status — consulta o status de uma venda Pix na Disrupty (upsell).
app.get('/api/pix-status', async (req, res) => {
  const pub = process.env.DISRUPTY_PUBLIC_KEY, priv = process.env.DISRUPTY_PRIVATE_KEY;
  if (!pub || !priv) return json(res, { error: 'Pagamento ainda não configurado.' }, 500);

  const id = String(req.query.id || ''), token = String(req.query.t || '');
  if (!/^\d{1,15}$/.test(id)) return json(res, { error: 'Pedido inválido.' }, 400);

  const esperado = createHmac('sha256', priv).update(`venda:${id}`).digest('hex').slice(0, 32);
  const a = Buffer.from(token), e = Buffer.from(esperado);
  if (a.length !== e.length || !timingSafeEqual(a, e)) return json(res, { error: 'Pedido inválido.' }, 403);

  try {
    const r = await fetch(`${API_UPSELL}/api/sales/${id}`, { headers: { 'x-api-public-key': pub, 'x-api-private-key': priv } });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      console.error('Disrupty status', r.status, JSON.stringify(d));
      return json(res, { error: 'Não foi possível consultar o pagamento.' }, 502);
    }
    return json(res, { status: d?.data?.status || 'PENDENTE' });
  } catch (err) {
    console.error('Disrupty indisponível', err);
    return json(res, { error: 'Não foi possível consultar o pagamento.' }, 502);
  }
});

// ───────────────────────────────────────────────────────────────
// GET/POST /api/antecipar — Pix da antecipação (R$ 4,99) na Disrupty.
const TITULO_ANTECIPACAO = 'Antecipação - Recado do Papai Noel';
const PRODUTO_ANTECIPACAO_ID = 11211;

async function statusVendaAntecipacao(id) {
  const r = await fetch(`${API_UPSELL}/api/sales/${id}`, { headers: { 'x-api-public-key': process.env.DISRUPTY_PUBLIC_KEY, 'x-api-private-key': process.env.DISRUPTY_PRIVATE_KEY } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d?.data?.status) return null;
  return String(d.data.status);
}

app.all('/api/antecipar', async (req, res) => {
  const r = String(req.query.r || '');
  if (!codigoValido(r)) return json(res, { ok: false, error: 'Recado inválido.' }, 400);
  let rec = await lerRecado(r);
  if (!rec) return json(res, { ok: false, error: 'Recado não encontrado.' }, 404);
  if (!rec.pago) return json(res, { ok: false, error: 'O vídeo principal ainda não está pago.' }, 400);

  const ant = rec.antecipacao;
  if (ant && ant.status === 'pago') return json(res, { ok: true, status: 'pago' });

  if (ant && ant.status === 'pendente' && ant.saleId && ant.pix && ant.pix.expira * 1000 > Date.now() + 60000) {
    if (!ant.pix.qr_base64) {
      ant.pix.qr_base64 = (await QRCode.toDataURL(ant.pix.qr_code, { margin: 1, width: 360 })).split(',')[1];
      await salvarRecado({ ...rec, antecipacao: ant });
    }
    let st = null;
    try { st = await statusVendaAntecipacao(ant.saleId); } catch (e) { console.error('antecipar status', e.message); }
    if (st === 'PAGO') {
      ant.status = 'pago'; ant.pagoEm = new Date().toISOString();
      await salvarRecado({ ...rec, antecipacao: ant });
      return json(res, { ok: true, status: 'pago' });
    }
    return json(res, { ok: true, status: 'pendente', pix: ant.pix, total: ant.total, id: ant.saleId, token: assinar(ant.saleId) });
  }

  // GET sem Pix pendente: informa o que já sabemos do lead (sem criar venda).
  if (req.method !== 'POST') {
    const p = rec.pedidoAtual ? await lerPedido(rec.pedidoAtual) : null;
    if (!p) return json(res, { ok: false, error: 'Pedido principal não encontrado. Avise o suporte.' }, 400);
    const nome = txtLongo(p.nome, 120), email = txtLongo(p.email, 160).toLowerCase(), cpf = dig(p.cpf);
    return json(res, {
      ok: true, status: 'novo',
      lead: {
        nome, email, cpf,
        faltando: [!nome && 'nome', !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && 'email', !cpfValidoPix(cpf) && 'cpf'].filter(Boolean),
      },
    });
  }

  // POST: completa os dados que faltam com o que a pessoa digitou e gera o Pix.
  const corpo = req.body || {};
  const p = rec.pedidoAtual ? await lerPedido(rec.pedidoAtual) : null;
  if (!p) return json(res, { ok: false, error: 'Pedido principal não encontrado. Avise o suporte.' }, 400);
  const nome = txtLongo(corpo.nome || p.nome, 120) || 'Cliente do Polo Norte';
  const email = txtLongo(corpo.email || p.email, 160).toLowerCase();
  const cpf = dig(corpo.cpf || p.cpf);
  if (!nome) return json(res, { ok: false, error: 'Digite o seu nome completo.' }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json(res, { ok: false, error: 'Digite um e-mail válido.' }, 400);
  if (!cpfValidoPix(cpf)) return json(res, { ok: false, error: 'Digite um CPF válido (é exigido pelo banco para o Pix).' }, 400);
  if (nome !== p.nome || email !== p.email || cpf !== dig(p.cpf)) await salvarPedido({ ...p, nome, email, cpf });

  const preco = Math.round(Number(process.env.ANTECIPACAO_PRECO || '4.99') * 100) / 100;
  const venda = {
    amount: preco,
    paymentMethod: 'PIX',
    customer: { name: nome, email, document: cpf },
    items: [{ title: TITULO_ANTECIPACAO, unitPrice: preco, quantity: 1, productId: PRODUTO_ANTECIPACAO_ID }],
    productId: PRODUTO_ANTECIPACAO_ID,
    externalId: `antecipacao-${rec.r}-${Date.now()}`,
    metadata: { origem: 'antecipacao', recado: rec.r },
  };
  const offerId = parseInt(process.env.DISRUPTY_OFFER_ID_ANTECIPACAO || '', 10);
  if (offerId > 0) venda.offerId = offerId;

  let d;
  try {
    const resp = await fetch(`${API_UPSELL}/api/sales`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-public-key': process.env.DISRUPTY_PUBLIC_KEY, 'x-api-private-key': process.env.DISRUPTY_PRIVATE_KEY },
      body: JSON.stringify(venda),
    });
    d = await resp.json().catch(() => ({}));
    if (!resp.ok || !d?.sale?.payment?.pix?.key) {
      console.error('Disrupty recusou a antecipação', resp.status, JSON.stringify(d));
      return json(res, { ok: false, error: 'Não conseguimos gerar o Pix agora. Tente de novo em instantes.' }, 502);
    }
  } catch (e) {
    console.error('Disrupty indisponível', e);
    return json(res, { ok: false, error: 'Não conseguimos falar com o banco agora. Tente de novo em instantes.' }, 502);
  }

  const s = d.sale, px = s.payment.pix;
  let base64 = typeof px.qrCodeBase64 === 'string' ? px.qrCodeBase64.replace(/^data:image\/\w+;base64,/, '') : '';
  if (!base64) base64 = (await QRCode.toDataURL(px.key, { margin: 1, width: 360 })).split(',')[1];
  const expiraMs = Date.parse(px.expiresAt || '') || Date.now() + 30 * 60000;
  const pix = { qr_code: px.key, qr_base64: base64, expira: Math.floor(expiraMs / 1000) };
  const novo = { status: 'pendente', saleId: s.id, total: s.totalAmount || Math.round(preco * 100), pix, criadoEm: new Date().toISOString() };
  await salvarRecado({ ...rec, antecipacao: novo });
  await store('pedidos').setJSON('venda-' + s.id, { token: rec.r, antecipacao: true });
  return json(res, { ok: true, status: 'pendente', pix, total: novo.total, id: s.id, token: assinar(s.id) });
});

// ───────────────────────────────────────────────────────────────
// POST /api/webhook/disrupty?t=SEGREDO — aviso de venda da Disrupty (o aviso não é confiado: reconfere na API).
app.post('/api/webhook/disrupty', async (req, res) => {
  if (req.query.t !== (process.env.WEBHOOK_SECRET || '')) return json(res, { ok: false }, process.env.WEBHOOK_SECRET ? 401 : 200);
  const b = req.body;
  if (!b || b.type !== 'TRANSACTION' || !b.id) return json(res, { ok: true });
  const idx = await store('pedidos').get('venda-' + String(b.id).replace(/\D/g, ''), { type: 'json' });
  if (!idx) return json(res, { ok: true });
  const p = await lerPedido(idx.token);
  if (p) { try { await conferirPedido(p); } catch (e) { console.error('webhook', e.message); return json(res, { ok: false }, 500); } }
  return json(res, { ok: true });
});

// ───────────────────────────────────────────────────────────────
// POST /api/log — a página de entrega avisa o que aconteceu. Só loga.
app.post('/api/log', (req, res) => {
  try {
    const b = req.body || {};
    console.log('entrega', String(b.r || '').slice(0, 8), String(b.ev || '').slice(0, 30), String(b.msg || '').slice(0, 200));
  } catch (e) { /* ignora */ }
  return res.status(204).end();
});

// Tratamento de erros async
app.use((err, req, res, next) => {
  console.error('erro', req.path, err.message);
  if (res.headersSent) return next(err);
  return json(res, { ok: false, error: 'Erro interno.' }, 500);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`funil ouvindo em :${PORT}`));
