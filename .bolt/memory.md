# Project memory

## Product intent & audience

- Funil de vendas em PT-BR com quiz → pagamento via Pix (integração Disrupty) → upsell ("Flagra do Noel") → confirmação; ofertas com ids específicos e funções serverless de pagamento/entrega.
- Público: pessoas comprando um "presente do Papai Noel" para alguém; lead pode anexar foto do local onde o presente será entregue.
- Usuário pretende hospedar o site na Netlify.

## Brand personality & voice

- Comunicação em português (BR) com o usuário; copy do funil também em PT-BR, tom informal/afetivo ("combinado", aviso do combinado).

## Visual design & UX direction

- Upsell é um stepper por etapas (foto → revisão → pagamento → confirmação), com divisor "ou" entre alternativas (ex.: "Tirar foto" / "Escolher da galeria") e botão de ação alternativo para pular.
- Confirmação usa botão de ação destaque (ex.: "Enviar a foto pelo WhatsApp") e notas de status do pedido ("Combinado: foto do lugar chega pelo WhatsApp").
- Revisão mostra thumb/resumo do pedido; precisa renderizar bem quando não há foto (evitar imagem quebrada).

## Decisions, constraints & rationale

- Fluxo da foto no upsell não é mais obrigatório: opção "enviar depois pelo WhatsApp" pula para revisão/pagamento; após pagamento, botão abre WhatsApp com mensagem pré-preenchida (nº do pedido + local escrito pelo lead).
- Número de WhatsApp da equipe configurável via campo `whatsapp` no topo do script do upsell (formato 55+DDD, só números); se vazio, abre WhatsApp sem contato de destino.
- Formulário de pedidos do upsell (`upsell-pedidos`) ganhou campo `foto_enviar` para registrar quando a foto virá via WhatsApp — validar submissões no painel Netlify após o próximo publish.
- Cadeia de mensagens usa função `atualizarNota`; cuidado com textos duplicados/quebrados e `renderRevisar` com foto nula.
- Deploy alvo: Netlify via publicação direta do Bolt; projeto tem `netlify.toml`, `build.sh` e funções registradas. Variáveis de pagamento (Disrupty, ids de ofertas) devem ser configuradas no painel Netlify após o primeiro publish, senão o Pix não funciona.
- Seletor de hosting provider só disponível antes de publicar na hospedagem do Bolt; publicar exige despublicar antes, se aplicável.

## Open questions & assumptions

- Número de WhatsApp de atendimento ainda não definido pelo usuário (campo `whatsapp` vazio por padrão).
- Assumido que a conta Netlify do usuário ainda não está conectada ao Bolt.
- Não confirmado se as variáveis da Disrupty já existem em algum ambiente ou precisam ser criadas do zero.
- Público, marca e estética visual detalhadas ainda não inferidos.