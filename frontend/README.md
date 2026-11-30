# frontend/ — tudo o que aparece na tela

A interface (React + TypeScript). Cada parte do sistema tem a sua pasta, com o mesmo nome que aparece no menu.

| Pasta ou arquivo | Para que serve |
|---|---|
| `conversas/` | Tela de Conversas |
| `painel/` | Painel do atendimento |
| `dashboard/` | Dashboard comercial |
| `contatos/` | Contatos |
| `conexoes/` | Conexões do WhatsApp por QR Code |
| `api-oficial/` | Tela API oficial (Meta) |
| `agentes/` | Agentes de IA |
| `configuracoes/` | Ajustes e Equipe |
| `login/` | Entrada no sistema |
| `api/` | Comunicação com o backend e dados compartilhados pelas telas |
| `componentes/` | Peças reaproveitadas e ícones |
| `estilos/` | O visual (CSS) |
| `public/` | Fontes. **Tudo o que estiver aqui fica público** |
| `main.tsx` | Ponto de entrada |
| `App.tsx` | Menu e troca de telas |
| `index.html` | Página que carrega a interface |
| `vite.config.ts` | Configuração que roda e compila a interface |
| `tsconfig.json` | Configuração do TypeScript |

Não confunda: `api/` é como as telas falam com o backend; `api-oficial/` é a tela da API do WhatsApp da Meta.

Para criar uma tela: crie a pasta dela, registre a tela em `App.tsx` e o ícone em `componentes/Icones.tsx`.

Para conferir uma mudança: `npm run verificar` (na pasta principal) e olhe a tela.
