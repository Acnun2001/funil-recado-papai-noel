# Project memory

## Product intent & audience

- Funil de vendas em PT-BR com quiz → pagamento via Pix (integração Disrupty) → entrega → confirmação; ofertas com ids específicos e funções serverless de pagamento/entrega.
- Público: pessoas comprando um "presente do Papai Noel" para alguém; lead pode anexar foto do local onde o presente será entregue.
- Tela de entrega (pós-pagamento): fila com cronômetro de 24h que, ao zerar, abre o vídeo automaticamente na mesma página; oferta de antecipação ("pular a fila") por R$ 4,99 via Pix.
- Usuário pretende hospedar o site na Netlify.

## Brand personality & voice

- Comunicação em português (BR) com o usuário; copy do funil em PT-BR, tom informal/afetivo ("combinado", aviso do combinado), estilo de urgência/desconto nos CTAs.

## Visual design & UX direction

- Upsell é um stepper por etapas (foto → revisão → pagamento → confirmação), com divisor "ou" entre alternativas (ex.: "Tirar foto" / "Escolher da galeria") e botão de ação alternativo para pular.
- Confirmação usa botão de ação destaque (ex.: "Enviar a foto pelo WhatsApp") e notas de status do pedido ("Combinado: foto do lugar chega pelo WhatsApp").
- Revisão mostra thumb/resumo do pedido; renderizar bem quando não há foto (evitar imagem quebrada).
- Recusa no upsell mostra popup de retenção sobre a página ("Espere! Não vá embora ainda") com preço do downsell em destaque; fechável via X, clique no fundo escuro, tecla Esc ou "Não, obrigado" — só depois leva à tela normal do downsell.
- Padrão de UX preferido: ofertas de "pular/antecipar" viram popups sobre a página atual em vez de navegação — recusar apenas fecha o popup e mantém o estado da tela (ex.: cronômetro da entrega não reinicia).

## Decisions, constraints & rationale

- **Upsell removido do fluxo automático do funil** (2024): após Pix aprovado, o lead vai direto da tela "Pagamento aprovado" para a tela de entrega (cronômetro 24h). Os dois pontos do quiz que redirecionavam ao upsell foram trocados pelo link de entrega e o código de redirecionamento sem uso foi removido.
- A página `/upsell/` continua existindo e acessível por link direto, fora do caminho automático; pode ser reintegrada a pedido do usuário.
- Precificação do upsell: R$ 7,90; downsell (após recusa): R$ 4,90. Preços atualizados na página da oferta, no funil de pagamento e no servidor do Pix; percentual de desconto recalculado automaticamente.
- Antecipação na entrega (pular a fila): R$ 4,99 via Pix, ofertada como popup ("Quer pular a fila?") apenas para quem veio do funil; recusa fecha o popup e permanece na entrega. Popup aparece uma única vez (recusa persistida); reabrir pelo link mostra direto a fila, mas antecipação continua acessível pela página própria.
- Entrega nunca redireciona para outra página: cronômetro roda na mesma tela e o vídeo abre nela ao zerar.
- Fluxo da foto no upsell não é obrigatório: opção "enviar depois pelo WhatsApp" pula para revisão/pagamento; após pagamento, botão abre WhatsApp com mensagem pré-preenchida (nº do pedido + local escrito pelo lead).
- Número de WhatsApp da equipe configurável via campo `whatsapp` no topo do script do upsell (formato 55+DDD, só números); se vazio, abre WhatsApp sem contato de destino.
- Formulário do upsell (`upsell-pedidos`) tem campo `foto_enviar` para registrar quando a foto virá via WhatsApp — validar submissões no painel Netlify após o próximo publish.
- Cadeia de mensagens usa função `atualizarNota`; cuidado com textos duplicados/quebrados e `renderRevisar` com foto nula.
- Deploy alvo: Netlify via publicação direta do Bolt; projeto tem `netlify.toml`, `build.sh` e funções registradas.
- ⚠️ Variáveis de pagamento no painel Netlify: se `UPSELL_PRECO`/`DOWNSELL_PRECO` existirem com valores antigos (14,90 / 7,90), o Pix sai com valores antigos — atualizar para 7,90 / 4,90 e republicar (verificar também a variável da antecipação de R$ 4,99).
- Seletor de hosting provider só disponível antes de publicar na hospedagem do Bolt; publicar exige despublicar antes, se aplicável.

## Open questions & assumptions

- Upsell fora do funil: saber se o usuário quer reaproveitá-lo em outro ponto do fluxo no futuro.
- Número de WhatsApp de atendimento ainda não definido (campo `whatsapp` vazio por padrão).
- Não confirmado se as variáveis da Disrupty/preços (incluindo a da antecipação) já existem no painel Netlify ou precisam ser criadas/atualizadas.
- Assumido que a conta Netlify do usuário ainda não está conectada ao Bolt.
- Mecanismo de persistência da recusa do popup de antecipação (flag no pedido vs. storage local) ainda a validar.