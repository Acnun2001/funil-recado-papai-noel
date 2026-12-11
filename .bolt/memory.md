# Project memory

## Product intent & audience

- Funil de vendas em PT-BR com quiz → pagamento via Pix (integração Disrupty) → entrega → confirmação; ofertas com ids específicos e funções serverless de pagamento/entrega.
- Público: pessoas comprando um "presente do Papai Noel" para alguém; lead pode anexar foto do local onde o presente será entregue.
- Tela de entrega (pós-pagamento): fila com cronômetro de 24h que, ao zerar, abre o vídeo automaticamente na mesma página; oferta de antecipação ("pular a fila") por R$ 4,99 via Pix.
- Usuário pretende hospedar o site na Netlify.
- Busca de pedidos por CPF: CPF é registrado no momento do pagamento; pedidos antigos (sem CPF indexado) são recuperados por varredura da lista completa de pedidos e passam a ficar registrados após a primeira busca.

## Brand personality & voice

- Copy do funil em PT-BR, tom informal/afetivo ("combinado", aviso do combinado), estilo de urgência/desconto nos CTAs.

## Visual design & UX direction

- Upsell é um stepper por etapas (foto → revisão → pagamento → confirmação), com divisor "ou" entre alternativas ("Tirar foto" / "Escolher da galeria") e botão alternativo para pular.
- Confirmação usa botão de ação destaque ("Enviar a foto pelo WhatsApp") e notas de status do pedido.
- Revisão mostra thumb/resumo do pedido; renderizar bem quando não há foto (evitar imagem quebrada).
- Recusa no upsell mostra popup de retenção sobre a página com preço do downsell em destaque; fechável via X, clique no fundo, Esc ou "Não, obrigado" — só depois leva à tela do downsell.
- Padrão de UX preferido: ofertas de "pular/antecipar" viram popups sobre a página atual em vez de navegação — recusar apenas fecha o popup e mantém o estado (cronômetro da entrega não reinicia).

## Decisions, constraints & rationale

- **Upsell removido do fluxo automático do funil**: após Pix aprovado, lead vai direto de "Pagamento aprovado" para a tela de entrega (cronômetro 24h). Pontos do quiz que redirecionavam ao upsell apontam para a entrega; `/upsell/` segue acessível por link direto, fora do caminho automático.
- Precificação: upsell R$ 7,90; downsell R$ 4,90; antecipação R$ 4,99. Preços na página da oferta, no funil de pagamento e no servidor do Pix; desconto recalculado automaticamente.
- Antecipação ofertada como popup apenas para quem veio do funil; recusa fecha o popup e permanece na entrega; aparece uma única vez (recusa persistida); reabrir pelo link mostra a fila.
- Entrega nunca redireciona: cronômetro roda na mesma tela e o vídeo abre nela ao zerar.
- Foto no upsell não é obrigatória: "enviar depois pelo WhatsApp" pula para revisão/pagamento; após pagamento, botão abre WhatsApp com mensagem pré-preenchida (nº do pedido + local escrito pelo lead).
- Número de WhatsApp do upsell configurável via campo `whatsapp` no topo do script do upsell (formato 55+DDD, só números); se vazio, abre WhatsApp sem destino.
- **Mensagens de WhatsApp na tela de entrega agora enviam a URL completa do pedido (domínio + código, ex. `https://site/?r=código`) em vez de só o código.** Vale para: botão "Falar com o suporte" e ícone flutuante (+55 11 96286-8435) e mensagem de "corrigir o vídeo" — nesta, o código de venda antigo (não mais usado pela Disrupty) foi removido, sobrando só o link.
- **Busca por CPF**: pedidos novos registram o CPF no pagamento (busca instantânea); para antigos, o servidor varre a lista completa (limite de 500 por busca) e indexa os encontrados. Só funciona com a versão nova publicada na Netlify.
- Formulário do upsell (`upsell-pedidos`) tem campo `foto_enviar` — validar submissões no painel Netlify após publish.
- Cadeia de mensagens usa `atualizarNota`; cuidado com textos duplicados/quebrados e `renderRevisar` com foto nula.
- Deploy alvo: Netlify via publicação direta do Bolt; projeto tem `netlify.tomenor`, `build.sh` e funções registradas.
- ⚠️ Variáveis no painel Netlify: se `UPSELL_PRECO`/`DOWNSELL_PRECO` existirem com valores antigos (14,90 / 7,90), o Pix sai com valores antigos — atualizar para 7,90 / 4,90 e republicar (verificar também a variável da antecipação).
- Seletor de hosting provider só disponível antes de publicar na hospedagem do Bolt; publicar exige despublicar antes, se aplicável.

## Open questions & assumptions

- Upsell fora do funil: saber se o usuário quer reaproveitá-lo em outro ponto do fluxo no futuro.
- Não confirmado se as variáveis da Disrupty/preços (incluindo a da antecipação) já existem no painel Netlify ou precisam ser criadas/atualizadas.
- Assumido que a conta Netlify do usuário ainda não está conectada ao Bolt.
- Mecanismo de persistência da recusa do popup de antecipação (flag no pedido vs. storage local) ainda a validar.
- Limite de 500 pedidos na varredura por CPF: hoje suficiente; reavaliar se o volume crescer.
- Validação do TikTok Pixel pendente: conferir no Gerenciador de Anúncios se os eventos de página aparecem após publicar.
- Alteração das mensagens de WhatsApp (link completo do pedido) feita no código e buildado, mas requer republicação na Netlify para valer no site.