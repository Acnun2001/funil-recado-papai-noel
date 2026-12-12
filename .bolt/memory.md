# Project memory

## Product intent & audience

- Funil de vendas em PT-BR: quiz → pagamento via Pix (Disrupty) → entrega → confirmação; ofertas com ids específicos.
- Público: compradores de um "presente do Papai Noel" para alguém; lead pode anexar foto do local de entrega.
- Entrega (pós-pagamento): fila com cronômetro de 24h que abre o vídeo na mesma página ao zerar; antecipação ("pular a fila") por R$ 4,99 via Pix.
- Busca de pedidos por CPF: pedidos novos instantâneos; antigos (sem CPF indexado) recuperados por varredura (limite 500) e indexados após a primeira busca.

## Brand personality & voice

- Copy PT-BR informal/afetivo ("combinado", aviso do combinado), tom de urgência/desconto nos CTAs.

## Visual design & UX direction

- Upsell é um stepper (foto → revisão → pagamento → confirmação), divisor "ou" entre "Tirar foto" / "Escolher da galeria".
- Confirmação com botão destaque ("Enviar a foto pelo WhatsApp") e notas de status; revisão tolera ausência de foto (evitar imagem quebrada).
- Recusa no upsell abre popup de retenção com downsell; fecha via X, clique no fundo ou Esc.
- Padrão preferido: ofertas de "pular/antecipar" viram popups sobre a página atual; recusar só fecha o popup, mantendo estado (cronômetro não reinicia).

## Decisions, constraints & rationale

- Upsell removido do fluxo automático: pós-Pix aprovado, lead vai direto para a entrega; `/upsell/` só por link direto. Preços: upsell R$ 7,90, downsell R$ 4,90, antecipação R$ 4,99.
- Antecipação como popup apenas para quem veio do funil; recusa persistida (aparece uma vez); link direto mostra a fila.
- Entrega nunca redireciona; vídeo abre na mesma tela.
- Foto no upsell opcional ("enviar depois pelo WhatsApp"); pós-pagamento abre WhatsApp com nº do pedido + local.
- WhatsApp configurável via campo `whatsapp` no topo do script do upsell (55+DDD, só números). Mensagens de entrega enviam URL completa do pedido (`https://site/?r=código`).
- Upsell usa formulário `upsell-pedidos` com campo `foto_enviar`; validar no painel após publish. Cadeia de mensagens usa `atualizarNota`; cuidado com textos duplicados e `renderRevisar` com foto nula.
- **Migração Netlify → VPS concluída na infra**: VPS Ubuntu 24.04 em `189.11.177.47` (chave efêmera `bolt-hostinger-migration` autorizada no root); Node 22, Nginx, PM2, firewall (22/80/443). Site e API respondem pelo IP.
- As 14 funções Netlify foram convertidas em servidor Node/Express único (`/opt/funil/vps`, `server.mjs`/`db.mjs`), mesma lógica de rotas; camada de dados trocada de Supabase-JS para Postgres direto (`pg`), lendo `.env` diretamente (não via PM2).
- Banco no Supabase (tabelas `pedidos`, `recados`, índice de CPF) criado e testado ponta a ponta; acesso restrito ao usuário exclusivo do servidor.
- Variáveis no VPS: preços (7,90/4,90/4,99), segredo do webhook e credenciais do banco já configurados; chaves da Disrupty **não** migradas (estão só no painel Netlify).
- Netlify permanece no ar como ambiente ativo/fallback durante a transição.

## Open questions & assumptions

- Pendente (usuário): colar `DISRUPTY_PUBLIC_KEY`/`DISRUPTY_PRIVATE_KEY` no `/opt/funil/vps/.env` (sem Pix real até lá).
- Pendente (usuário): Personal Access Token da Netlify para migrar pedidos/recados antigos para o novo banco.
- Pendente (usuário): domínio + DNS apontando para `189.11.177.49` → instalar HTTPS e ajustar Nginx.
- Upsell fora do funil: reaproveitar em outro ponto do fluxo no futuro?
- Mecanismo de persistência da recusa do popup de antecipação (flag no pedido vs. storage local) a validar.
- Limite de 500 pedidos na varredura por CPF: reavaliar se o volume crescer.
- TikTok Pixel: conferir eventos após publicar/migrar.
- Variáveis antigas `UPSELL_PRECO`/`DOWNSELL_PRECO` no painel Netlify (14,90/7,90) causam Pix com valores errados se o site ainda rodar lá — devem estar 7,90/4,90.