// Ofertas e adicionais do Recado do Papai Noel.
// Preços em CENTAVOS (como o quiz espera). Para a Disrupty eles vão em reais (centavos / 100).
// Os ids das ofertas na Disrupty vêm das variáveis de ambiente do Netlify:
//   DISRUPTY_OFFER_COMPLETO, DISRUPTY_OFFER_CURTO, DISRUPTY_OFFER_UPGRADE
// Os códigos (GYMAKT, 9TWKVW, 7F229N) e os ids dos adicionais (41, 54...) são só nomes internos que o quiz já usa.

// Adicionais. "ativo: false" = não aparece no quiz.
// Atenção: colorir, carta e história eram PDFs gerados pelo servidor original (/extra/...), e o "vídeo no WhatsApp"
// era enviado por ele. A página de entrega mostra os cartões, mas a geração/envio precisa de uma solução sua.
const IMG = '/03_imagens/checkout_e_order_bumps/';
const ADICIONAIS = {
  41: { codigo: 'SKCUZ9', tipo: 'crianca2', ativo: true, titulo: 'Vídeo para a 2ª criança', descricao: 'Mais uma criança no mesmo link, com o nome dela.' },
  54: { codigo: 'S9FA32', tipo: 'crianca3', ativo: true, titulo: 'Vídeo para a 3ª criança', descricao: 'Mais uma criança no mesmo link, com o nome dela.' },
  55: { codigo: 'NSGA3B', tipo: 'colorir', ativo: true, titulo: 'Livro de Colorir do Papai Noel (personalizado)', descricao: '12 páginas para imprimir e colorir: capa com o nome da criança, 10 desenhos de Natal e uma página para ela desenhar o próprio presente. Chega junto com o vídeo, no mesmo link.', imagem: IMG + 'colorir-v3.jpg' },
  56: { codigo: 'WAJJ76', tipo: 'carta', ativo: true, titulo: 'Carta do Papai Noel para imprimir', descricao: 'Carta do Papai Noel personalizada com o nome, a idade e as coisas boas que a criança fez neste ano, pronta para imprimir.', imagem: IMG + 'carta-v3.jpg' },
  57: { codigo: 'UV89JA', tipo: 'whatsapp', ativo: true, titulo: 'Receber o vídeo no WhatsApp', descricao: 'O link do vídeo chega no WhatsApp informado na compra, pronto para assistir e compartilhar.', imagem: IMG + 'whatsapp-v3.jpg' },
  58: { codigo: 'R6N4WD', tipo: 'historia', ativo: true, titulo: 'Uma História do Polo Norte', descricao: 'Um livrinho ilustrado de 9 páginas em que a criança é quem salva o Natal: ela ajuda o Papai Noel a acender a Estrela do Polo Norte. Para ler junto ou imprimir.', imagem: IMG + 'historia-v3.jpg' },
};

// Preço de cada adicional em cada oferta (centavos): [preço, preço "de"]
const PRECO_KIDS_COMPLETO = [490, 0], PRECO_KIDS_CURTO = [290, 0], PRECO_PDF = [299, 1490];
function precosAdicionais(kids) {
  return { 41: kids, 54: kids, 55: PRECO_PDF, 56: PRECO_PDF, 57: PRECO_PDF, 58: PRECO_PDF };
}

export const OFERTAS = {
  GYMAKT: { chave: 'completo', env: 'DISRUPTY_OFFER_COMPLETO', plano: 'completo', titulo: 'Vídeo completo do Papai Noel', preco: 990, preco_original: 4990, adicionais: precosAdicionais(PRECO_KIDS_COMPLETO) },
  '9TWKVW': { chave: 'curto', env: 'DISRUPTY_OFFER_CURTO', plano: 'basico', titulo: 'Recadinho do Papai Noel', preco: 490, preco_original: 990, adicionais: precosAdicionais(PRECO_KIDS_CURTO) },
  '7F229N': { chave: 'upgrade', env: 'DISRUPTY_OFFER_UPGRADE', plano: 'completo', titulo: 'Vídeo completo do Papai Noel', preco: 790, preco_original: 4990, adicionais: precosAdicionais(PRECO_KIDS_COMPLETO) },
};

export const PRODUTO = 'Recado do Papai Noel';
// Produto cadastrado na Disrupty: toda venda Pix vai vinculada a ele, com este nome no item principal.
export const PRODUTO_DISRUPTY = { id: 11211, nome: 'Recadinho do Papai Noel' };export const PIX_EXPIRA_MIN = 30;
// Taxa que a Disrupty acrescenta ao Pix (centavos). Só para MOSTRAR no resumo do quiz: a Disrupty soma sozinha
// (customerFeeAmount); por isso ela NÃO entra no "amount" enviado, senão o cliente pagaria a taxa duas vezes.
export const TAXA_PIX = 98;

export function oferta(codigo) {
  return Object.prototype.hasOwnProperty.call(OFERTAS, codigo) ? OFERTAS[codigo] : null;
}

// Oferta da Disrupty usada em TODOS os planos (Completo, Recadinho e Upgrade).
// Para um plano usar outra oferta, crie a variável dele no Netlify (DISRUPTY_OFFER_COMPLETO, _CURTO ou _UPGRADE).
const OFERTA_PADRAO_DISRUPTY = 27607;   // oferta do produto 11211 na Disrupty

/** Id da oferta na Disrupty (inteiro). */
export function offerIdDisrupty(of) {
  const v = parseInt(process.env[of.env] || '', 10);
  return Number.isFinite(v) && v > 0 ? v : OFERTA_PADRAO_DISRUPTY;
}

/** Adicionais ativos de uma oferta, no formato que o quiz lê. */
export function adicionaisDe(of) {
  return Object.keys(of.adicionais).map(Number).filter((id) => ADICIONAIS[id] && ADICIONAIS[id].ativo).map((id) => {
    const a = ADICIONAIS[id], [preco, de] = of.adicionais[id];
    return { id, codigo: a.codigo, titulo: a.titulo, descricao: a.descricao, preco, preco_original: de, imagem: a.imagem || '' };
  });
}

export function adicional(id) {
  return ADICIONAIS[id] || null;
}
