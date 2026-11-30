# backend/ — o motor do sistema (back-end)

Roda no Node. Recebe as mensagens do WhatsApp, chama a IA, guarda os dados e atende os pedidos das telas.

| Arquivo ou pasta | Para que serve |
|---|---|
| `index.js` | Liga o servidor e conecta as partes |
| `config.js` | Lê o `.env` e define caminhos, modelo e preço da IA. **Não mude de pasta:** a raiz do projeto é calculada a partir dele |
| `rotas.js` | Pedidos que vêm das telas (`/api/...`) |
| `atendimento.js` | Caminho de cada mensagem: registra, espera, escolhe o agente e responde |
| `ia/` | Os agentes de inteligência artificial |
| `whatsapp/` | As duas formas de ligar o WhatsApp |
| `acesso/` | Login, contas e verificação em duas etapas |
| `banco/` | Regras dos dados e gravação |
| `comum/` | Peças usadas por várias partes |

O servidor **não recarrega sozinho**: depois de mudar algo aqui, reinicie-o.
