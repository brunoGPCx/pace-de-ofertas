# Pace de Ofertas

[![Netlify Status](https://api.netlify.com/api/v1/badges/42f93cd6-0006-41f8-a74c-aa04b411d35c/deploy-status)](https://app.netlify.com/projects/pace-de-ofertas/deploys)

Landing page para o grupo Pace de Ofertas, com foco em tênis, roupas, relógios e acessórios de corrida.

- Site: https://pace-de-ofertas.netlify.app/
- Painel: https://pace-de-ofertas.netlify.app/admin.html
- Hospedagem: Netlify, com publicação automática da branch `main`.

## Administração

O painel usa login Google restrito à conta autorizada e permite:

- acompanhar visitas, cliques e conversão;
- cadastrar e ordenar grupos do WhatsApp;
- pausar ou marcar grupos como lotados;
- alternar automaticamente para o próximo grupo conforme a estimativa de ocupação.

As configurações e métricas ficam no Firebase e são separadas das informações do Achados 3D.

## Arquivos principais

- `index.html`: página pública.
- `app.js`: animações e comportamento da interface.
- `groups.js`: seleção automática do grupo ativo.
- `analytics.js`: coleta das métricas próprias.
- `admin.html`: painel administrativo.
- `firestore.rules`: regras de segurança do Firebase.
- `_headers`: cabeçalhos de segurança do Netlify.
- `privacidade.html`: política de privacidade.

## Publicação

Cada push na branch `main` gera automaticamente uma nova publicação no projeto `pace-de-ofertas` do Netlify.
