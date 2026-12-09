# Project memory

## Product intent & audience

- Projeto inclui um fluxo de quiz com pagamento via Pix (integração Disrupty), com ofertas com ids específicos e funções serverless de pagamento/entrega.
- Usuário pretende hospedar o site na Netlify.

## Brand personality & voice

- Comunicação em português (BR) com o usuário.

## Visual design & UX direction

- Não inferido ainda além da existência do quiz como jornada principal do usuário.

## Decisions, constraints & rationale

- Deploy alvo: Netlify via publicação direta do Bolt (sem GitHub); projeto possui `netlify.toml`, `build.sh` e funções registradas — já compatível.
- Variáveis de ambiente de pagamento (chaves Disrupty, ids de ofertas) devem ser configuradas no painel da Netlify após o primeiro publish, senão o Pix do quiz não funciona.
- Seletor de hosting provider só disponível enquanto o projeto não está publicado na hospedagem do Bolt; publicar exige despublicar antes, se aplicável.

## Open questions & assumptions

- Assumido que a conta Netlify do usuário ainda não está conectada ao Bolt.
- Não confirmado se as variáveis da Disrupty já existem em algum ambiente ou precisam ser criadas do zero.
- Detalhes de produto (público, marca, estética visual) ainda não inferidos.