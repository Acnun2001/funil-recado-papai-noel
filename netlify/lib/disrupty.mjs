// Cliente da API de Sellers da Disrupty (Modo Seller). Só roda no servidor: a chave privada nunca vai para o navegador.
// Docs: https://app.disruptybr.app/llms.txt
// Regras da API: request em REAIS, respostas em CENTAVOS; o 201 não é pagamento confirmado.

const BASE = (process.env.DISRUPTY_API_URL || 'https://api-sellers.disruptybr.app').replace(/\/+$/, '');

function chaves() {
  const pub = process.env.DISRUPTY_PUBLIC_KEY, priv = process.env.DISRUPTY_PRIVATE_KEY;
  if (!pub || !priv) throw new Error('DISRUPTY_PUBLIC_KEY / DISRUPTY_PRIVATE_KEY não configuradas no Netlify');
  return { 'x-api-public-key': pub, 'x-api-private-key': priv };
}

async function chamar(metodo, caminho, corpo) {
  const r = await fetch(BASE + caminho, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...chaves() },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  let j = null;
  try { j = await r.json(); } catch (e) { j = null; }
  return { status: r.status, ok: r.ok, json: j };
}

/** Cria a venda Pix. Devolve { ok, sale } ou { ok:false, status, erro } com o corpo de erro da Disrupty. */
export async function criarVendaPix(corpo) {
  const r = await chamar('POST', '/api/sales', corpo);
  if (r.ok && r.json && r.json.sale) return { ok: true, sale: r.json.sale };
  return { ok: false, status: r.status, erro: r.json || {} };
}

/** Consulta a venda. Devolve o status da Disrupty (PENDENTE, PAGO, ...) ou null se não deu para consultar. */
export async function statusVenda(id) {
  const r = await chamar('GET', '/api/sales/' + encodeURIComponent(id));
  if (r.ok && r.json && r.json.data && r.json.data.status) return String(r.json.data.status);
  return null;
}
