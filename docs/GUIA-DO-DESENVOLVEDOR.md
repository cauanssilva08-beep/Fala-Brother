# Guia do desenvolvedor

Para quem vai modificar o código. O que o sistema faz e como se usa está no
[README](../README.md); aqui está **onde mexer e o que não quebrar**.

## Preparar o ambiente

Precisa do Node 20 ou mais novo.

```bash
git clone https://github.com/guibrsl16/FalaBrother.git
cd FalaBrother
npm install
cp .env.example .env
npm start
```

A interface abre em `http://localhost:5173` e o servidor usa a porta 8787.

**Antes do primeiro `npm start`, confira o `.env`:**

- `DATABASE_URL` vazia: os dados ficam em arquivos JSON no seu computador.
  Preenchida, o sistema grava no banco apontado. Não use o banco de produção
  para desenvolver.
- `PASTA_DADOS`: vazia usa `dados/` dentro do projeto.
- Não copie a pasta `dados/` nem o `.env` de outra instalação. Eles guardam
  chaves, contas, conversas de clientes e as credenciais dos números de
  WhatsApp. Com essas credenciais, o seu computador passa a agir em nome do
  número real.
- Para testar o WhatsApp, use um número só de testes.

## Conferir uma mudança

| O que mudou | Como conferir |
|---|---|
| Qualquer coisa em `frontend/` | `npm run verificar` (tipos + build) e olhar a tela. O Vite recarrega sozinho |
| Qualquer coisa em `backend/` | `node --check caminho/do/arquivo.js` (só pega erro de sintaxe), depois **reiniciar o servidor**: ele não recarrega sozinho |
| Respostas dos agentes | Teste na tela **Agentes** (usa a API de verdade e tem custo) |

**Não há testes automatizados.** `npm run verificar` não executa o servidor.
Mudanças no atendimento ou no WhatsApp precisam ser testadas em uso.

`npm run verificar` e `npm run producao` regravam a pasta `dist/`, que é a
interface que o servidor entrega. Não rode na pasta de uma instalação em uso
sem querer atualizar a tela dela.

## Mapa do código

A explicação de cada arquivo está no README da própria pasta.

| Pasta | Conteúdo |
|---|---|
| [`frontend/`](../frontend/README.md) | Visão geral da interface |
| [`frontend/conversas/`](../frontend/conversas/README.md) | Tela de Conversas |
| [`frontend/painel/`](../frontend/painel/README.md) | Painel |
| [`frontend/dashboard/`](../frontend/dashboard/README.md) | Dashboard |
| [`frontend/contatos/`](../frontend/contatos/README.md) | Contatos |
| [`frontend/conexoes/`](../frontend/conexoes/README.md) | Conexões |
| [`frontend/api-oficial/`](../frontend/api-oficial/README.md) | Tela API oficial |
| [`frontend/agentes/`](../frontend/agentes/README.md) | Agentes |
| [`frontend/configuracoes/`](../frontend/configuracoes/README.md) | Ajustes e Equipe |
| [`frontend/login/`](../frontend/login/README.md) | Entrada no sistema |
| [`frontend/api/`](../frontend/api/README.md) | Comunicação com o backend |
| [`frontend/componentes/`](../frontend/componentes/README.md) | Peças reaproveitadas |
| [`frontend/estilos/`](../frontend/estilos/README.md) | Visual |
| [`backend/`](../backend/README.md) | Início, rotas e caminho da mensagem |
| [`backend/ia/`](../backend/ia/README.md) | Agentes de IA |
| [`backend/whatsapp/`](../backend/whatsapp/README.md) | QR Code e API oficial |
| [`backend/acesso/`](../backend/acesso/README.md) | Login e duas etapas |
| [`backend/banco/`](../backend/banco/README.md) | Regras dos dados e gravação |
| [`backend/comum/`](../backend/comum/README.md) | Peças compartilhadas |

## Onde fazer cada alteração

| Quero… | Onde |
|---|---|
| Criar uma tela | Pasta nova em `frontend/`; em `App.tsx`, incluir em `TELAS` e na parte que desenha cada tela; ícone em `frontend/componentes/Icones.tsx` |
| Criar uma ação nova (tela → servidor) | `backend/rotas.js` → regra em `backend/banco/estado.js` ou `backend/atendimento.js` → `frontend/api/api.ts` → tipos em `frontend/api/tipos.ts` |
| Mudar cores ou tema | Variáveis em `frontend/estilos/base.css` |
| Mudar o que o agente **diz** | Tela **Agentes**; padrões em `backend/ia/sementes.js` |
| Mudar o que o agente **pode fazer** | `ferramentas()` em `backend/ia/claude.js` e o efeito em `backend/atendimento.js` |
| Mudar quando a IA responde ou pausa | `backend/atendimento.js` |
| Mudar o modelo ou o preço | `backend/config.js` |

`sementes.js` só vale para uma instalação sem dados. Mudar esse arquivo não
altera os agentes já gravados.

## Regras que não podem quebrar

- **Quem escreve à mão assume a conversa.** A IA pausa e só volta com
  "Devolver à IA".
- **O que o agente pode fazer fica no código, não no prompt.** As ferramentas
  são `transferir_para_atendente`, `registrar_interesse` e
  `passar_para_outro_agente`.
- **O agente não inventa preço nem outros dados.** `claude.js` tem travas para
  isso; não as remova para "melhorar" uma resposta.
- **As etapas `matriculado` e `perdido` são marcadas pela equipe**, nunca pela
  IA.
- **Dados de atendimento passam por `estado.js`.** A exceção são `usuarios` e
  `sessoes`, que pertencem a `acesso.js`.
- **Mantenha `syncFullHistory: false`.** O pedido de histórico completo faz o
  WhatsApp derrubar a conexão (código 428).
- **"Buscar mensagens mais antigas" é por conversa e sob clique.** Não
  automatize: rajadas de pedidos podem levar o WhatsApp a restringir o número.
- **Fotos de perfil são buscadas sob demanda**, nunca em massa.
- **Antes de atualizar o Baileys**, leia em `conexoes.js` o comentário sobre o
  reenvio de mídia vencida: há uma correção feita à mão.
- **O cache de prompt da IA depende de o começo do histórico não mudar.** Se o
  custo subir, veja se os tokens lidos do cache caíram a zero.
- **Se trocar o modelo**, atualize também o preço em `config.js`; o Painel usa
  esse valor.

## Convenções

- Português do Brasil no código, nos comentários e na tela.
- Cada arquivo e cada bloco tem uma legenda dizendo do que se trata. Ao criar
  ou mudar um trecho, escreva ou atualize a legenda dele.
- Módulos ES, sem ponto e vírgula, aspas simples, 2 espaços, vírgula final.
- No CSS, use as variáveis de cor em vez de cores soltas.
- Trabalhe em uma branch e abra um pull request para a `main`.
- Nunca envie ao repositório `.env`, `dados/` ou qualquer chave.

## Pontos de atenção

- `conexoes.js` é o maior arquivo do servidor e concentra estado em memória.
  Dividi-lo é uma boa melhoria, de preferência depois de existirem testes.
- No Windows, a porta 5173 às vezes continua ocupada depois que o processo é
  encerrado à força. Se o Vite subir em outra porta, encerre o processo antigo.
- No modo arquivo, `scripts/redefinir-2fa.js` procura os dados só em `dados/`,
  dentro do projeto: ele não segue `PASTA_DADOS`.
