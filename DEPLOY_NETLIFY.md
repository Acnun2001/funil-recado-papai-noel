# Colocar no ar: Netlify + Disrupty

## Como funciona

```
landing (/)  →  quiz (/quiz.html)  →  prévia  →  planos / dados (com CPF)
      →  /api/pedido  →  Disrupty cria o Pix  →  quiz mostra o QR
      →  /api/status a cada 3 s  →  PAGO  →  entrega (/?r=CÓDIGO)
```

O navegador nunca fala com a Disrupty. Quem fala com ela são as funções do Netlify, que guardam a chave privada.

| Função | O que faz |
|---|---|
| `GET /api/oferta/:codigo` | preço e adicionais (de `netlify/lib/config.mjs`) |
| `POST /api/criar` | guarda as respostas do quiz e devolve o código do recado |
| `POST /api/espera` | guarda a 2ª e a 3ª criança antes do pagamento |
| `POST /api/pedido` | cria a venda Pix na Disrupty (`POST /api/sales`) |
| `GET /api/status/:token` | consulta a venda (`GET /api/sales/:id`) e libera o recado quando está `PAGO` |
| `GET /api/ver?r=` | dados do recado para a página de entrega |
| `POST /api/editar`, `/api/apagar-foto`, `/api/log` | correção, foto e registro da página de entrega |
| `POST /api/webhook/disrupty` | aviso de venda (opcional) |

Os recados e os pedidos ficam guardados no Netlify Blobs, que já vem com o site. Não precisa de banco de dados.

## 1. Na Disrupty

1. Gere as chaves em **Configurações → Integrações → Chaves de API**.
2. Cadastre o produto **Recado do Papai Noel** e 3 ofertas:
   - Vídeo completo: R$ 9,90
   - Recadinho: R$ 4,90
   - Upgrade: R$ 7,90
3. Anote o id de cada oferta.

Os preços que valem na cobrança são os de `netlify/lib/config.mjs`. Se mudar um preço na Disrupty, mude lá também.

## 2. Subir para o Netlify

O build precisa rodar no Netlify, porque ele instala as dependências das funções e monta a pasta `dist`. Arrastar a pasta para o Netlify Drop **não funciona**.

1. Crie um repositório no GitHub e envie esta pasta inteira.
2. No Netlify: **Add new site → Import an existing project →** escolha o repositório. O `netlify.toml` já define o build, a pasta publicada e as funções.

## 3. Variáveis de ambiente

Em **Site configuration → Environment variables**:

| Nome | Valor |
|---|---|
| `DISRUPTY_PUBLIC_KEY` | chave pública |
| `DISRUPTY_PRIVATE_KEY` | chave privada (nunca no HTML nem no GitHub) |
| `DISRUPTY_OFFER_COMPLETO` | (opcional) id da oferta Vídeo completo; sem ela vale `27607` |
| `DISRUPTY_OFFER_CURTO` | (opcional) id da oferta Recadinho; sem ela vale `27607` |
| `DISRUPTY_OFFER_UPGRADE` | (opcional) id da oferta Upgrade; sem ela vale `27607` |
| `WEBHOOK_SECRET` | (opcional) uma senha qualquer, para o webhook |
Depois de salvar, rode **Deploys → Trigger deploy**.

Sem o id da oferta a venda é criada, mas a Disrupty não dispara o rastreamento (Pixel/UTMify) da venda.

## 4. Webhook (opcional)

O quiz e a página de entrega já perguntam à Disrupty se a venda foi paga. O webhook só agiliza a confirmação quando a pessoa fecha a página antes.

Cadastre na Disrupty (`POST /api/webhook`): `https://SEU-SITE.netlify.app/api/webhook/disrupty?t=SUA_SENHA`, com a mesma senha que está em `WEBHOOK_SECRET`.

O aviso não é usado como prova de pagamento: a função sempre confere a venda direto na API.

## 5. Teste de ponta a ponta

1. Faça o quiz até o Pix com um CPF válido e pague R$ 4,90 (Recadinho).
2. A tela deve mudar sozinha para "Pagamento aprovado" em até uns 10 s.
3. "Assistir ao vídeo agora" abre `/?r=…` com o vídeo completo.
4. Na Disrupty, a venda aparece como paga, vinculada à oferta.
5. Se algo falhar: **Netlify → Logs → Functions** mostra a resposta da Disrupty.

## Upsell: Flagra do Noel (`/upsell/`)

Depois do Pix aprovado, o quiz mostra "Pagamento aprovado!" e, em cerca de 2,5 s, abre `/upsell/` (uma vez por pedido).
O nome, o e-mail, o WhatsApp, o CPF e as UTMs vão na URL. O upsell guarda esses dados, tira tudo da barra de endereço antes de carregar o Pixel e já deixa os campos preenchidos no Pix dele.
No fim do upsell, tanto quem comprou quanto quem recusou vê o botão **Assistir ao meu vídeo**, que volta para o recado (`/?r=…`).

- **Funções:** `/api/pix` (cria o Pix do upsell) e `/api/pix-status`. Elas usam as mesmas `DISRUPTY_PUBLIC_KEY` e `DISRUPTY_PRIVATE_KEY`.
- **Variáveis próprias do upsell:**

| Nome | Valor |
|---|---|
| `DISRUPTY_OFFER_ID` | (opcional) id da oferta do upsell; padrão `27649` (produto `11234`) |
| `UPSELL_PRECO` | (opcional) preço em reais; padrão `14.90` |
| `DOWNSELL_PRECO` | (opcional) preço da oferta de desconto; padrão `7.90` |
| `DISRUPTY_OFFER_ID_DESCONTO` | (opcional) id da oferta de desconto; sem ela usa a oferta do upsell (`27649`) |

- **Pedidos do upsell:** chegam pelo Netlify Forms, com a foto e as instruções. Em **Forms**, clique em **Enable form detection** e faça um novo deploy. Depois, em **Form notifications**, cadastre o seu e-mail para os formulários `upsell-pedidos` e `upsell-pagos`. A entrega do vídeo do upsell é feita por você, no WhatsApp do cliente.
- **Pixel:** 1693106755686196, com PageView, ViewContent e eventos próprios (UpsellAceito, UpsellRecusado...). O Purchase não sai daqui, porque quem envia é a Disrupty.
- **Privacidade:** `upsell/privacidade/index.html` está sem empresa responsável. Inclua o nome, o CNPJ e um e-mail de contato (exigência da LGPD). As páginas de termos e privacidade da pasta `mirror` não foram copiadas, porque identificam outra empresa (Innovarte).

## Pendências (fora do código)

- **Voz do nome**: as cenas, vozes e enfeites ainda vêm de `recado.mundocentral.online`. Esse servidor não é seu e pode sair do ar ou bloquear o acesso a qualquer momento. Para outros nomes além dos que estão nesse banco, o vídeo fala "minha querida/meu querido".
- **Suporte**: coloque o seu WhatsApp em `var SUPORTE = ''` no começo do script de `01_paginas_e_codigo/entrega_video.html`. Enquanto estiver vazio, os botões de suporte ficam escondidos.
- **Adicionais em PDF e "vídeo no WhatsApp"**: estão à venda, mas a entrega não está pronta. Os cartões de colorir, carta e história na página de entrega abrem `/extra/...`, que dá erro 404 (eram PDFs gerados pelo servidor original). O "vídeo no WhatsApp" não é enviado automaticamente: os pedidos com esse adicional aparecem na Disrupty, e o envio tem que ser manual. Para desligar algum, use `ativo: false` em `config.mjs`.
- **Rastreamento**: `landing_page.html` e `quiz.html` ainda carregam o GTM e o Pixel do funil original (`track.mundocentral.online`, pixel `2942519286106610`). Troque pelos seus antes de anunciar.
- **Download do MP4**: o vídeo é montado no próprio celular da pessoa (não há gravador na nuvem). Funciona no Chrome e no Safari atuais, mas pode ser lento em aparelhos fracos.
