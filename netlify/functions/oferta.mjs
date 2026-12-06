// GET /api/oferta/:codigo — preço e adicionais de uma oferta, no formato que o quiz lê.
import { PRODUTO, PIX_EXPIRA_MIN, TAXA_PIX, oferta, adicionaisDe } from '../lib/config.mjs';
import { json } from '../lib/util.mjs';

export default async (req, context) => {
  const codigo = context.params.codigo, of = oferta(codigo);
  if (!of) return json({ ok: false, error: 'Oferta não encontrada' }, 404);
  return json({
    ok: true,
    codigo,
    produto: PRODUTO,
    preco: of.preco,
    preco_original: of.preco_original,
    pedir_cpf: true,          // a Disrupty exige CPF para gerar o Pix
    pix_expira_min: PIX_EXPIRA_MIN,
    taxa: TAXA_PIX,           // taxa da plataforma, mostrada no resumo e somada no total
    taxa_titulo: 'Taxa da plataforma de pagamento',
    gateway: 'disrupty',
    bumps: adicionaisDe(of),
    ft: 'disrupty',           // o quiz só confere se existe
  });
};

export const config = { path: '/api/oferta/:codigo' };
