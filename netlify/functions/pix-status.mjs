// Consulta o status de uma venda Pix na Disrupty. Devolve só o status (nunca dados do cliente).
import { createHmac, timingSafeEqual } from "node:crypto";

const API = "https://api-sellers.disruptybr.app";
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export default async (req) => {
  const pub = process.env.DISRUPTY_PUBLIC_KEY;
  const priv = process.env.DISRUPTY_PRIVATE_KEY;
  if (!pub || !priv) return json({ error: "Pagamento ainda não configurado." }, 500);

  const url = new URL(req.url);
  const id = url.searchParams.get("id") || "";
  const token = url.searchParams.get("t") || "";
  if (!/^\d{1,15}$/.test(id)) return json({ error: "Pedido inválido." }, 400);

  // o token impede que alguém consulte vendas de outras pessoas trocando o id
  const esperado = createHmac("sha256", priv).update(`venda:${id}`).digest("hex").slice(0, 32);
  const a = Buffer.from(token), e = Buffer.from(esperado);
  if (a.length !== e.length || !timingSafeEqual(a, e)) return json({ error: "Pedido inválido." }, 403);

  try {
    const r = await fetch(`${API}/api/sales/${id}`, { headers: { "x-api-public-key": pub, "x-api-private-key": priv } });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      console.error("Disrupty status", r.status, JSON.stringify(d));
      return json({ error: "Não foi possível consultar o pagamento." }, 502);
    }
    return json({ status: d?.data?.status || "PENDENTE" });
  } catch (err) {
    console.error("Disrupty indisponível", err);
    return json({ error: "Não foi possível consultar o pagamento." }, 502);
  }
};

export const config = { path: "/api/pix-status" };
