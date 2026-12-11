// POST /api/pedido — cria a venda Pix na Disrupty e devolve o Pix para o quiz mostrar.
// O preço é sempre o do servidor (config.mjs); o que o navegador manda serve só para escolher a oferta e os adicionais.
import QRCode from 'qrcode';
import { oferta, offerIdDisrupty, adicional, PIX_EXPIRA_MIN, TAXA_PIX, PRODUTO_DISRUPTY } from '../lib/config.mjs';
import { criarVendaPix } from '../lib/disrupty.mjs';
import { json, lerCorpo, novoCodigo, codigoValido, lerRecado, salvarRecado, lerPedido, salvarPedido, pedidos, cpfValido, conferirPedido, indexarCpf } from '../lib/util.mjs';

const UTMS = { utm_source: 'utmSource', utm_medium: 'utmMedium', utm_campaign: 'utmCampaign', utm_content: 'utmContent', utm_term: 'utmTerm' };
const reais = (centavos) => Math.round(centavos) / 100;
const txt = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'Método não permitido' }, 405);
  const b = await lerCorpo(req);
  if (!b) return json({ ok: false, error: 'Pedido inválido.' }, 400);
  if (b.site) return json({ ok: false, error: 'Pedido inválido.' }, 400);   // campo escondido: só robô preenche

  const of = oferta(b.oferta);
  if (!of) return json({ ok: false, error: 'Oferta inválida. Atualize a página.' }, 400);
  if (!codigoValido(b.rc)) return json({ ok: false, error: 'Não achamos as respostas do quiz. Atualize a página.' }, 400);
  const rec = await lerRecado(b.rc);
  if (!rec) return json({ ok: false, error: 'Não achamos as respostas do quiz. Atualize a página.' }, 400);

  // dados do comprador
  const nome = txt(b.nome, 120), email = txt(b.email, 160).toLowerCase(), tel = String(b.telefone || '').replace(/\D/g, '').slice(-11), cpf = String(b.cpf || '').replace(/\D/g, '');
  const campos = {};
  if (nome.split(/\s+/).length < 2) campos.nome = 'Digite seu nome e sobrenome';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) campos.email = 'Digite um e-mail válido';
  if (tel.length < 10) campos.telefone = 'Digite o WhatsApp com DDD';
  if (!cpfValido(cpf)) campos.cpf = 'Digite um CPF válido (é exigido para gerar o Pix)';
  if (Object.keys(campos).length) return json({ ok: false, error: 'Confira os dados destacados.', campos });

  // itens: oferta + adicionais que existem nesta oferta (2ª criança só junto com a 3ª se as duas vierem)
  const ids = [...new Set((Array.isArray(b.bumps) ? b.bumps : []).map(Number))].filter((id) => of.adicionais[id] && adicional(id) && adicional(id).ativo);
  const temKid2 = ids.includes(41), temKid3 = ids.includes(54);
  const usados = ids.filter((id) => id !== 54 || temKid2);   // 3ª criança sem a 2ª não faz sentido
  const qtd = 1 + (temKid2 ? 1 : 0) + (temKid2 && temKid3 ? 1 : 0);
  // item principal com o nome e o id do produto na Disrupty (o plano escolhido vai no metadata)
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
      if (st === 'pago') return json({ ok: true, pago: true, token: ant.token });
      if (st === 'pendente' && ant.assinatura === assinatura && ant.pix && ant.pix.expira * 1000 > Date.now() + 60000)
        return json({ ok: true, token: ant.token, total: ant.total, pix: ant.pix });
    }
  }

  const token = novoCodigo();
  const q = new URL(req.url).searchParams;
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
    return json({ ok: false, error: 'Não conseguimos gerar o Pix agora. Tente de novo em instantes.' });
  }
  if (!r.ok) {
    const e = r.erro || {}, motivo = e.details && e.details.reason;
    console.error('Disrupty recusou a venda', r.status, JSON.stringify(e).slice(0, 500));
    const porMotivo = { CUSTOMER_DOCUMENT_INVALID: ['cpf', 'CPF não aceito. Confira os números.'], CUSTOMER_EMAIL_INVALID: ['email', 'E-mail não aceito. Confira.'], CUSTOMER_PHONE_INVALID: ['telefone', 'WhatsApp não aceito. Confira o DDD e o número.'] };
    if (porMotivo[motivo]) return json({ ok: false, error: 'Confira os dados destacados.', campos: { [porMotivo[motivo][0]]: porMotivo[motivo][1] } });
    return json({ ok: false, error: 'Não conseguimos gerar o Pix agora. Tente de novo em instantes.' });
  }

  const sale = r.sale, px = (sale.payment && sale.payment.pix) || {};
  if (!px.key) {
    console.error('Venda sem copia e cola', sale.id);
    return json({ ok: false, error: 'Não conseguimos gerar o Pix agora. Tente de novo em instantes.' });
  }
  let base64 = typeof px.qrCodeBase64 === 'string' ? px.qrCodeBase64.replace(/^data:image\/\w+;base64,/, '') : '';
  if (!base64) base64 = (await QRCode.toDataURL(px.key, { margin: 1, width: 360 })).split(',')[1];   // a Disrupty às vezes não manda a imagem
  const expiraMs = Date.parse(px.expiresAt || '') || Date.now() + PIX_EXPIRA_MIN * 60000;
  const pix = { qr_code: px.key, qr_base64: base64, expira: Math.floor(expiraMs / 1000) };

  const p = {
    token, r: rec.r, saleId: sale.id, oferta: b.oferta, plano: of.plano, qtd, bumps: usados, adicionais,
    total: sale.totalAmount || totalCentavos + TAXA_PIX, pix,   // totalAmount da Disrupty já inclui a taxa status: 'pendente', assinatura,
    email, nome, cpf, telefone: tel, criadoEm: new Date().toISOString(),
  };
  await salvarPedido(p);
  await pedidos().setJSON('venda-' + sale.id, { token });   // o webhook chega só com o id da venda
  await indexarCpf(cpf, token);   // /entrega acha o pedido pelo CPF do lead
  rec.pedidoAtual = token;
  rec.pedidos = [...(rec.pedidos || []), String(sale.id)].slice(-10);
  await salvarRecado(rec);

  return json({ ok: true, token, total: p.total, pix });
};

export const config = { path: '/api/pedido' };
