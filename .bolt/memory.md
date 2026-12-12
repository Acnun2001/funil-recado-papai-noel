# Project memory

## Product intent & audience

- Funil de vendas em PT-BR com quiz → pagamento via Pix (integração Disrupty) → entrega → confirmação; ofertas com ids específicos e funções serverless de pagamento/entrega.
- Público: pessoas comprando um "presente do Papai Noel" para alguém; lead pode anexar foto do local onde o presente será entregue.
- Tela de entrega (pós-pagamento): fila com cronômetro de 24h que, ao zerar, abre o vídeo automaticamente na mesma página; oferta de antecipação ("pular a fila") por R$ 4,99 via Pix.
- Busca de pedidos por CPF: CPF registrado no pagamento; pedidos antigos (sem CPF indexado) recuperados por varredura da lista completa e passam a ficar registrados após a primeira busca.
- Migração de hosting em andamento: usuário forneceu acesso SSH a um VPS (usuário `acn`, host Windows local `DESKTOP-AN2L9ND`); ambiente local gerou uma chave efêmera própria (`bolt-hostinger-migration`) cuja pública o usuário precisa autorizar no VPS antes do provisionamento. Netlify deve permanecer no ar durante a migração.

## Brand personality & voice

- Copy do funil em PT-BR, tom informal/afetivo ("combinado", aviso do combinado), estilo de urgência/desconto nos CTAs.

## Visual design & UX direction

- Upsell é um stepper (foto → revisão → pagamento → confirmação), divisor "ou" entre "Tirar foto" / "Escolher da galeria", botão alternativo para pular.
- Confirmação usa botão destaque ("Enviar a foto pelo WhatsApp") e notas de status; revisão mostra thumb/resumo e lida com ausência de foto (evitar imagem quebrada).
- Recusa no upsell abre popup de retenção com downsell em destaque; fecha via X, clique no fundo, Esc ou "Não, obrigado".
- Padrão de UX preferido: ofertas de "pular/antecipar" viram popups sobre a página atual em vez de navegação — recusar apenas fecha o popup e mantém o estado (cronômetro da entrega não reinicia).

## Decisions, constraints & rationale

- **Upsell removido do fluxo automático**: após Pix aprovado, lead vai direto para a entrega (cronômetro 24h); `/upsell/` acessível só por link direto.
- Precificação: upsell R$ 7,90; downsell R$ 4,90; antecipação R$ 4,99 — refletida na página da oferta, funil de pagamento e servidor Pix; desconto recalculado automaticamente.
- Antecipação como popup apenas para quem veio do funil; recusa persistida (aparece uma única vez); link direto mostra a fila.
- Entrega nunca redireciona: vídeo abre na mesma tela ao zerar o cronômetro.
- Foto no upsell opcional: "enviar depois pelo WhatsApp" pula para revisão/pagamento; pós-pagamento, botão abre WhatsApp com mensagem pré-preenchida (nº do pedido + local escrito).
- Número de WhatsApp do upsell configurável via campo `whatsapp` no topo do script do upsell (55+DDD, só números); se vazio, abre sem destino.
- Mensagens de WhatsApp na entrega enviam a URL completa do pedido (`https://site/?r=código`) — suporte, ícone flutuante e "corrigir o vídeo"; código de venda antigo removido desta última.
- Busca por CPF: pedidos novos instantâneos; antigos via varredura (limite 500) com indexação; exige versão nova publicada.
- Formulário do upsell (`upsell-pedidos`) tem campo `foto_enviar` — validar submissões no painel Netlify após publish.
- Cadeia de mensagens usa `atualizarNota`; cuidado com textos duplicados e `renderRevisar` com foto nula.
- Deploy atual: Netlify (projeto tem `netlify.tomenor`, `build.sh`, funções registradas); migração para VPS planejada, Netlify ativa como fallback durante transição.
- ⚠️ Variáveis no painel Netlify: `UPSELL_PRECO`/`DOWNSELL_PRECO` antigos (14,90/7,90) fazem o Pix sair com valores errados — devem estar 7,90/4,90; verificar também a variável da antecipação.
- Seletor de hosting provider só disponível antes de publicar na hospedagem do Bolt; publicar exige despublicar antes, se aplicável.

## Open questions & assumptions

- Upsell fora do funil: reaproveitar em outro ponto do fluxo no futuro?
- Não confirmado se as variáveis da Disrupty/preços (incl. antecipação) existem no painel Netlify ou precisam ser criadas/atualizadas.
- Assumido que a conta Netlify do usuário ainda não está conectada ao Bolt.
- Mecanismo de persistência da recusa do popup de antecipação (flag no pedido vs. storage local) a validar.
- Limite de 500 pedidos na varredura por CPF: reavaliar se o volume crescer.
- TikTok Pixel: conferir eventos no Gerenciador de Anúncios após publicar.
- Alterações das mensagens de WhatsApp feitas no código/build, mas dependem de republicação.
- Migração para VPS: aguardando o usuário autorizar a chave pública efêmera no servidor; detalhes do VPS (provedor, stack alvo, domínio/DNS) ainda não confirmados.