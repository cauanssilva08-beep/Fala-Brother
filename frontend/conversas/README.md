# conversas/ — tela de Conversas

A tela tem três colunas: lista, conversa aberta e ficha.

| Arquivo | Para que serve |
|---|---|
| `Conversas.tsx` | A tela, a lista, a busca e os filtros |
| `ConversaAberta.tsx` | Cabeçalho, ações, mensagens e caixa de envio |
| `Balao.tsx` | Uma mensagem ou aviso do sistema |
| `Anexo.tsx` | Imagem, vídeo, áudio, documento, contato e player de áudio |
| `GravadorDeAudio.tsx` | Gravação pelo microfone |
| `Ficha.tsx` | Dados da pessoa, etiquetas, interesse e agente |
| `corDoEstado.ts` | Cor de cada estado da conversa |

Não retire o `React.memo`: sem ele, uma mensagem nova pode cortar um áudio que está tocando.
