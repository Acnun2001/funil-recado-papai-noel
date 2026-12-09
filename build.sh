#!/usr/bin/env bash
# Monta a pasta "dist" com as páginas, as funções e toda a mídia que o quiz e a entrega usam.
set -e
rm -rf dist
mkdir -p dist/media/recado/{v2/audio,deco,presentes,quiz,voz2/nome,voz2/especial,bumps} dist/02_videos

cp -r 01_paginas_e_codigo dist/
cp -r 02_videos/pagina_inicial dist/02_videos/
mkdir -p dist/03_imagens
cp -r 03_imagens/pagina_inicial 03_imagens/checkout_e_order_bumps dist/03_imagens/
cp -r upsell dist/

# /media/recado/v2 = cenas do vídeo (mp4), capas (jpg) e áudio das cenas
cp 02_videos/cenas_papai_noel_v2/*.mp4 dist/media/recado/v2/
cp 03_imagens/capas_cenas_v2/*.jpg dist/media/recado/v2/
cp 04_audios/cenas_v2/*.mp3 dist/media/recado/v2/audio/

# enfeites do certificado e desenhos dos presentes
cp 03_imagens/decoracao_certificado/*.png dist/media/recado/deco/
cp 03_imagens/presentes/*.png dist/media/recado/presentes/

# clipes do Papai Noel animado em cada etapa do quiz
cp 02_videos/quiz_etapas/*.mp4 dist/media/recado/quiz/

# vozes dos nomes (nome/) e gravações especiais (especial/)
cp 05_fontes/vozes_nomes/*.mp3 dist/media/recado/voz2/nome/
cp 05_fontes/vozes_especiais/*.mp3 dist/media/recado/voz2/especial/

# imagens dos adicionais e listas de nomes
cp 03_imagens/checkout_e_order_bumps/{colorir-v3,carta-v3,whatsapp-v3,historia-v3}.jpg dist/media/recado/bumps/
cp 01_paginas_e_codigo/json/nomes-lista.json dist/nomes-lista.json
cp 01_paginas_e_codigo/json/nomes_voz2.json dist/media/recado/voz2/nomes.json
cp 01_paginas_e_codigo/json/nomes_api.json dist/nomes_api.json
