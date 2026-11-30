# backend/banco/ — os dados

Tudo o que o sistema guarda sobre o atendimento. Esta pasta tem **código**; os dados em si ficam em `dados/` ou no Postgres.

| Arquivo | Para que serve |
|---|---|
| `estado.js` | Regras de ajustes, agentes, conversas, mensagens e indicadores |
| `armazenamento.js` | Grava em arquivos JSON ou em Postgres (`DATABASE_URL`) |

O restante do sistema usa os dados por `estado.js`. A exceção são contas e sessões, de `../acesso/acesso.js`.

**Não renomeie esta pasta para `dados`:** o Git ignora qualquer pasta com esse nome.
