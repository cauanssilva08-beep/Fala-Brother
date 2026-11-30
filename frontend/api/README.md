# api/ — comunicação com o backend

O que todas as telas usam por trás.

| Arquivo | Para que serve |
|---|---|
| `api.ts` | Todos os pedidos ao backend e os avisos em tempo real |
| `estado.tsx` | Os dados compartilhados pelas telas (`useLoja`) |
| `tipos.ts` | Formato dos dados trocados com o backend |

Do outro lado, quem recebe esses pedidos é `backend/rotas.js` (o login fica em `backend/acesso/acesso.js`).
