// POST /api/antecipar?r=CÓDIGO — cria a venda Pix da antecipação (R$ 4,99) na Disrupty e devolve o Pix.
// Variáveis de ambiente (Netlify → Site configuration → Environment variables):
//   DISRUPTY_PUBLIC_KEY / DISRUPTY_PRIVATE_KEY (as mesmas do funil)
//   ANTECIPACAO_PRECO (opcional, em reais; padrão 4.99)
//   DISRUPTY_OFFER_ID_ANTECIPACAO (opcional: id da oferta da antecipação na Disrupty)
import { createHmac } from "node:crypto";
import QRCode from 'qrcode';
import { codigoValido, lerRecado, salvarRecado, lerPedido, salvarPedido, pedidos, cpfValido } from "../lib/util.mjs";
import { PRODUTO_DISRUPTY } from "../lib/config.mjs";

const API = "https://api-sellers.disruptybr.app";
const TITULO = "Antecipação - Recado do Papai Noel";
const PRODUTO_ID = 11211; // mesmo produto do funil; a antecipação é um extra dele

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const dig = (v) => String(v ?? "").replace(/\D/g, "");
const txt = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

const assinar = (id) =>
  createHmac("sha256", process.env.DISRUPTY_PRIVATE_KEY).update(`venda:${id}`).digest("hex").slice(0, 32);

// Consulta o status de uma venda na Disrupty (mesma chamada que o pix-status usa).
async function statusVenda(id) {
  const r = await fetch(`${API}/api/sales/${id}`, { headers: { "x-api-public-key": process.env.DISRUPTY_PUBLIC_KEY, "x-api-private-key": process.env.DISRUPTY_PRIVATE_KEY } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d?.data?.status) return null;
  return String(d.data.status);
}

export default async (req) => {
  const url = new URL(req.url);
  const r = url.searchParams.get("r") || "";
  if (!codigoValido(r)) return json({ ok: false, error: "Recado inválido." }, 400);
  const rec = await lerRecado(r);
  if (!rec) return json({ ok: false, error: "Recado não encontrado." }, 404);
  if (!rec.pago) return json({ ok: false, error: "O vídeo principal ainda não está pago." }, 400);

  // A antecipação já paga: informa o status sem criar outra venda.
  const ant = rec.antecipacao;
  if (ant && ant.status === "pago") return json({ ok: true, status: "pago" });

  // Mesmo Pix de volta enquanto ele estiver válido (rede caiu, F5, volta do app do banco).
  if (ant && ant.status === "pendente" && ant.saleId && ant.pix && ant.pix.expira * 1000 > Date.now() + 60000) {
    if (!ant.pix.qr_base64) {   // Pix antigo salvo sem imagem: desenha a partir do copia e cola
      ant.pix.qr_base64 = (await QRCode.toDataURL(ant.pix.qr_code, { margin: 1, width: 360 })).split(',')[1];
      await salvarRecado({ ...rec, antecipacao: ant });
    }
    let st = null;
    try { st = await statusVenda(ant.saleId); } catch (e) { console.error("antecipar status", e.message); }
    if (st === "PAGO") {
      ant.status = "pago"; ant.pagoEm = new Date().toISOString();
      await salvarRecado({ ...rec, antecipacao: ant });
      return json({ ok: true, status: "pago" });
    }
    return json({ ok: true, status: "pendente", pix: ant.pix, total: ant.total, id: ant.saleId, token: assinar(ant.saleId) });
  }

  // GET sem Pix pendente: informa o que já sabemos do lead (sem criar venda), para a página pedir só o que falta.
  if (req.method !== "POST") {
    const p = rec.pedidoAtual ? await lerPedido(rec.pedidoAtual) : null;
    if (!p) return json({ ok: false, error: "Pedido principal não encontrado. Avise o suporte." }, 400);
    const nome = txt(p.nome, 120), email = txt(p.email, 160).toLowerCase(), cpf = dig(p.cpf);
    return json({
      ok: true, status: "novo",
      lead: {
        nome, email, cpf,
        faltando: [!nome && "nome", !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && "email", !cpfValido(cpf) && "cpf"].filter(Boolean),
      },
    });
  }

  // POST: completa os dados que faltam com o que a pessoa digitou e gera o Pix.
  const corpo = await req.json().catch(() => ({}));
  const p = rec.pedidoAtual ? await lerPedido(rec.pedidoAtual) : null;
  if (!p) return json({ ok: false, error: "Pedido principal não encontrado. Avise o suporte." }, 400);
  const nome = txt(corpo.nome || p.nome, 120) || "Cliente do Polo Norte";
  const email = txt(corpo.email || p.email, 160).toLowerCase();
  const cpf = dig(corpo.cpf || p.cpf);
  if (!nome) return json({ ok: false, error: "Digite o seu nome completo." }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ ok: false, error: "Digite um e-mail válido." }, 400);
  if (!cpfValido(cpf)) return json({ ok: false, error: "Digite um CPF válido (é exigido pelo banco para o Pix)." }, 400);
  // Guarda os dados completos no pedido: a próxima antecipação (ou outro extra) já sai sem pedir nada.
  if (nome !== p.nome || email !== p.email || cpf !== dig(p.cpf)) await salvarPedido({ ...p, nome, email, cpf });

  const preco = Math.round(Number(process.env.ANTECIPACAO_PRECO || "4.99") * 100) / 100;
  const venda = {
    amount: preco,
    paymentMethod: "PIX",
    customer: { name: nome, email, document: cpf },
    items: [{ title: TITULO, unitPrice: preco, quantity: 1, productId: PRODUTO_ID }],
    productId: PRODUTO_ID,
    externalId: `antecipacao-${rec.r}-${Date.now()}`,
    metadata: { origem: "antecipacao", recado: rec.r }
  };
  const offerId = parseInt(process.env.DISRUPTY_OFFER_ID_ANTECIPACAO || "", 10);
  if (offerId > 0) venda.offerId = offerId;

  let d;
  try {
    const resp = await fetch(`${API}/api/sales`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-public-key": process.env.DISRUPTY_PUBLIC_KEY, "x-api-private-key": process.env.DISRUPTY_PRIVATE_KEY },
      body: JSON.stringify(venda)
    });
    d = await resp.json().catch(() => ({}));
    if (!resp.ok || !d?.sale?.payment?.pix?.key) {
      console.error("Disrupty recusou a antecipação", resp.status, JSON.stringify(d));
      return json({ ok: false, error: "Não conseguimos gerar o Pix agora. Tente de novo em instantes." }, 502);
    }
  } catch (e) {
    console.error("Disrupty indisponível", e);
    return json({ ok: false, error: "Não conseguimos falar com o banco agora. Tente de novo em instantes." }, 502);
  }

  const s = d.sale, px = s.payment.pix;
  let base64 = typeof px.qrCodeBase64 === "string" ? px.qrCodeBase64.replace(/^data:image\/\w+;base64,/, "") : "";
  if (!base64) base64 = (await QRCode.toDataURL(px.key, { margin: 1, width: 360 })).split(',')[1];   // a Disrupty às vezes não manda a imagem
  const expiraMs = Date.parse(px.expiresAt || "") || Date.now() + 30 * 60000;
  const pix = { qr_code: px.key, qr_base64: base64, expira: Math.floor(expiraMs / 1000) };
  const novo = { status: "pendente", saleId: s.id, total: s.totalAmount || Math.round(preco * 100), pix, criadoEm: new Date().toISOString() };
  await salvarRecado({ ...rec, antecipacao: novo });
  await pedidos().setJSON("venda-" + s.id, { token: rec.r, antecipacao: true });
  return json({ ok: true, status: "pendente", pix, total: novo.total, id: s.id, token: assinar(s.id) });
};

export const config = { path: "/api/antecipar" };
