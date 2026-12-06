FUNIL COMPLETO (MOBILE) — RECADO DO PAPAI NOEL
URL original: https://recado-papai-noel.mundocentral.online/
Quiz:         https://recado-papai-noel.mundocentral.online/quiz
Entrega:      https://recado.mundocentral.online/
Checkout:     https://pay.mundocentral.online/c/GYMAKT

ESTRUTURA DO PACOTE
-------------------
01_paginas_e_codigo/
  - landing_page.html          : Página inicial do funil (versão mobile)
  - quiz.html                  : Página interativa completa do quiz + prévia + ofertas + checkout Pix embutido
  - checkout_fallback.html     : Página de checkout alternativa (plano completo GYMAKT)
  - entrega_video.html         : Página final de entrega/download do vídeo após o pagamento
  - recado.css                 : Folha de estilo da página de entrega
  - js/                        : Scripts do player (player2.js, carregando.js, mediabunny, etc.)
  - json/                      : Dados das perguntas (dados.json), lista de nomes (nomes-lista.json, nomes_api.json) e ofertas/order bumps (oferta_completo.json, oferta_curto.json, oferta_upgrade.json)

02_videos/
  - pagina_inicial/            : VSL completa (vsl-completo.mp4) e prévia muda em loop (vsl-previa.mp4)
  - quiz_etapas/               : Todos os 10 vídeos curtos 4:5 do Papai Noel exibidos nas etapas do quiz (s0-cartinha.mp4 a s9-tchau.mp4)
  - cenas_papai_noel_v2/       : Todos os 11 vídeos verticais em alta definição (720x1280) usados na montagem da prévia e do vídeo final (s0 a s9 + s3-duendes-curto.mp4)

03_imagens/
  - pagina_inicial/            : Capa da VSL (vsl-capa.webp) e imagem OG (vsl.jpg)
  - capas_cenas_v2/            : 10 capas/posters JPG das cenas do Papai Noel
  - decoracao_certificado/     : 6 PNGs originais com transparência usados no certificado e nas animações (azevinho, estrela, papai-noel, presentes, rena, treno)
  - presentes/                 : Todos os 23 PNGs originais dos presentes escolhíveis no quiz
  - checkout_e_order_bumps/    : Banner do checkout e imagens dos 4 order bumps (colorir-v3, carta-v3, whatsapp-v3, historia-v3)

04_audios/
  - cenas_v2/                  : Áudios MP3 sincronizados das cenas faladas do Papai Noel
  - falas/                     : 12 falas fixas do Papai Noel (cartinha, livro mágico, lista, presente, certificado, Feliz Natal, etc.)
  - idades/                    : 12 áudios de idade (1 a 12 anos)
  - conquistas/                : 40 áudios das 20 conquistas (versões -1 e -2)
  - combinados/                : 34 áudios dos 17 combinados (versões principal e -2)
  - remetentes/                : 20 áudios de todos os parentescos/remetentes
  - exemplo_nome/              : Exemplo de áudio de nome (sofia.mp3)

05_fontes/
  - Arquivos .woff2 das fontes utilizadas no funil mobile (Archivo, Baloo 2, Fraunces, Inter, Plus Jakarta Sans)

06_prints_telas_mobile/
  - 20 capturas de tela em resolução mobile (iPhone) percorrendo todas as telas do funil, da landing page até o checkout.

_inventario_urls.json
  - Lista completa com a URL original e o tamanho em bytes de cada arquivo baixado.
