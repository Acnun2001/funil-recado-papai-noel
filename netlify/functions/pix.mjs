// Cria a cobrança Pix do upsell na Disrupty (Modo Seller).
// Variáveis de ambiente (Netlify → Site configuration → Environment variables):
//   DISRUPTY_PUBLIC_KEY   (obrigatória)
//   DISRUPTY_PRIVATE_KEY  (obrigatória)
//   DISRUPTY_OFFER_ID     (recomendada: id da oferta do upsell na Disrupty; sem ela o tracking UTMify/Pixel da Disrupty não funciona)
//   UPSELL_PRECO          (opcional, em reais; padrão 14.90)
//   DOWNSELL_PRECO        (opcional, em reais; padrão 7.90: oferta de desconto para quem recusou)
//   DISRUPTY_OFFER_ID_DESCONTO (opcional: id da oferta de R$ 7,90 na Disrupty; se faltar, usa DISRUPTY_OFFER_ID)
import { createHmac } from "node:crypto";

const API = "https://api-sellers.disruptybr.app";
const TITULO = "Flagra do Noel - Noel entrando na sua casa";
const PRODUTO_ID = 11234;   // produto do upsell na Disrupty
const OFERTA_ID = 27649;    // oferta do upsell na Disrupty (as variáveis DISRUPTY_OFFER_ID* podem trocar)
const TRACK = { utm_source: "utmSource", utm_medium: "utmMedium", utm_campaign: "utmCampaign", utm_content: "utmContent", utm_term: "utmTerm", src: "src", sck: "sck" };

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const dig = (v) => String(v ?? "").replace(/\D/g, "");
const txt = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

const assinar = (id) =>
  createHmac("sha256", process.env.DISRUPTY_PRIVATE_KEY).update(`venda:${id}`).digest("hex").slice(0, 32);

function cpfValido(c) {
  if (c.length === 14) return true; // CNPJ
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  for (let t = 9; t < 11; t++) {
    let s = 0;
    for (let i = 0; i < t; i++) s += +c[i] * (t + 1 - i);
    if (((s * 10) % 11) % 10 !== +c[t]) return false;
  }
  return true;
}

const MOTIVOS = {
  CUSTOMER_DOCUMENT_INVALID: "CPF recusado pelo banco. Confira os números.",
  CUSTOMER_PHONE_INVALID: "WhatsApp inválido. Confira o número com DDD.",
  CUSTOMER_EMAIL_INVALID: "E-mail inválido. Confira o endereço."
};

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);
  const pub = process.env.DISRUPTY_PUBLIC_KEY;
  const priv = process.env.DISRUPTY_PRIVATE_KEY;
  if (!pub || !priv) return json({ error: "Pagamento ainda não configurado. Avise o suporte." }, 500);

  let b;
  try { b = await req.json(); } catch { return json({ error: "Dados inválidos." }, 400); }

  const name = txt(b.name, 100);
  const email = txt(b.email, 150).toLowerCase();
  let phone = dig(b.phone);
  if (phone.length >= 12 && phone.startsWith("55")) phone = phone.slice(2);
  const document = dig(b.document);

  if (name.length < 3) return json({ error: "Digite seu nome completo." }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: "Confira o e-mail." }, 400);
  if (!cpfValido(document)) return json({ error: "CPF inválido. Confira os números." }, 400);

  // o preço é sempre decidido aqui no servidor: só existem as duas ofertas
  const desconto = b.oferta === "desconto";
  const preco = Math.round(Number(desconto ? (process.env.DOWNSELL_PRECO || "7.90") : (process.env.UPSELL_PRECO || "14.90")) * 100) / 100;
  const venda = {
    amount: preco,
    paymentMethod: "PIX",
    customer: { name, email, document, ...(phone.length >= 10 ? { phone } : {}) },
    items: [{ title: desconto ? `${TITULO} (desconto)` : TITULO, unitPrice: preco, quantity: 1, productId: PRODUTO_ID }],
    productId: PRODUTO_ID,
    externalId: `${desconto ? "downsell" : "upsell"}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    metadata: { origem: desconto ? "downsell-noel-entrando" : "upsell-noel-entrando" }
  };
  const offerId = parseInt((desconto ? process.env.DISRUPTY_OFFER_ID_DESCONTO : "") || process.env.DISRUPTY_OFFER_ID || OFERTA_ID, 10);
  if (offerId > 0) venda.offerId = offerId;
  const tracking = b.tracking && typeof b.tracking === "object" ? b.tracking : {};
  for (const [de, para] of Object.entries(TRACK)) {
    if (tracking[de]) venda[para] = txt(tracking[de], 200);
  }

  let r, d;
  try {
    r = await fetch(`${API}/api/sales`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-public-key": pub, "x-api-private-key": priv },
      body: JSON.stringify(venda)
    });
    d = await r.json().catch(() => ({}));
  } catch (e) {
    console.error("Disrupty indisponível", e);
    return json({ error: "Não conseguimos falar com o banco agora. Tente de novo em instantes." }, 502);
  }

  if (!r.ok || !d?.sale?.payment?.pix?.key) {
    console.error("Disrupty recusou a venda", r.status, JSON.stringify(d));
    const motivo = MOTIVOS[d?.details?.reason];
    if (motivo) return json({ error: motivo }, 400);
    if (r.status === 401) return json({ error: "Pagamento mal configurado (chaves). Avise o suporte." }, 500);
    return json({ error: "Não foi possível gerar o Pix. Confira seus dados e tente de novo." }, 502);
  }

  const s = d.sale;
  return json({
    id: s.id,
    token: assinar(s.id),
    status: s.status,
    totalCents: s.totalAmount ?? s.amount,
    pix: { key: s.payment.pix.key, qr: s.payment.pix.qrCodeBase64 || "", expiresAt: s.payment.pix.expiresAt || null }
  });
};

export const config = { path: "/api/pix" };
