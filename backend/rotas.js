/**
 * As rotas HTTP que a tela usa.
 *
 * Tudo aqui é fino de propósito: valida a entrada, chama estado.js ou
 * atendimento.js e devolve JSON. Regra de negócio não mora neste arquivo.
 */
import express from 'express'
import * as estado from './banco/estado.js'
import * as atendimento from './atendimento.js'
import * as whatsapp from './whatsapp/whatsapp.js'
import * as acesso from './acesso/acesso.js'
import * as conexoes from './whatsapp/conexoes.js'
import { historicoParaApi, rodarAgente, temChave } from './ia/claude.js'
import { inscrever } from './comum/eventos.js'
import { ESFORCOS, MODELO_PADRAO } from './config.js'

/** Tudo aqui já passou por acesso.exigirSessao (ver index.js): req.usuario existe. */
export const rotas = express.Router()

/* ------------------------------------------------------------------ */
/* Abertura                                                            */
/* ------------------------------------------------------------------ */

/** Tudo o que a tela precisa ao abrir. */
rotas.get('/estado', (req, res) => {
  res.json({
    ajustes: estado.semSegredos(),
    agentes: estado.agentes(),
    conversas: estado.conversas(),
    conexoes: conexoes.listar({ comQr: req.usuario.papel === 'admin' }),
    indicadores: estado.indicadores(),
    canal: {
      whatsappConfigurado: whatsapp.configurado(),
      modelo: MODELO_PADRAO,
    },
  })
})

/* ------------------------------------------------------------------ */
/* Tempo real                                                          */
/* ------------------------------------------------------------------ */

/** Canal de atualizações em tempo real. */
rotas.get('/eventos', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  })
  res.write('retry: 3000\n\n')
  const cancelar = inscrever(res, { admin: req.usuario.papel === 'admin' })
  req.on('close', cancelar)
})

/* ------------------------------------------------------------------ */
/* Conversas                                                           */
/* ------------------------------------------------------------------ */

/** Lista as conversas. */
rotas.get('/conversas', (req, res) => {
  res.json(estado.conversas())
})

/** Histórico de uma conversa. */
rotas.get('/conversas/:id/mensagens', (req, res) => {
  const conv = estado.conversa(req.params.id)
  if (!conv) return res.status(404).json({ erro: 'Conversa não encontrada.' })
  res.json(estado.mensagens(req.params.id))
})

/** Os bytes de uma imagem, áudio, documento ou figurinha recebida. 404 se nunca baixou (ou falhou). */
rotas.get('/conversas/:id/mensagens/:mensagemId/midia', async (req, res) => {
  const conv = estado.conversa(req.params.id)
  if (!conv?.conexaoId) return res.status(404).end()
  const mensagem = estado.mensagens(conv.id).find((m) => m.id === req.params.mensagemId)
  // vídeo antigo foi guardado sem mimetype; contato e localização não têm arquivo
  const mimetype = mensagem?.anexo?.mimetype || (mensagem?.anexo?.tipo === 'video' ? 'video/mp4' : '')
  if (!mensagem?.waId || !mimetype) return res.status(404).end()
  try {
    // forcar=1 vem do botão "Tentar de novo": tenta mesmo que tenha falhado há pouco
    const bytes = await conexoes.obterMidia(conv.conexaoId, mensagem.waId, { forcar: req.query.forcar === '1' })
    if (!bytes) return res.status(404).end()
    res.set('Cache-Control', 'private, max-age=604800')
    res.type(mimetype)
    if (mensagem.anexo.nomeArquivo) {
      // nome com acento ou emoji quebrava o cabeçalho: vai uma versão só
      // ASCII para navegador antigo e a versão completa em filename*
      const nome = mensagem.anexo.nomeArquivo
      const soAscii = nome.normalize('NFD').replace(/[^\x20-\x7E]/g, '').replace(/["\\]/g, '') || 'arquivo'
      res.set('Content-Disposition', `inline; filename="${soAscii}"; filename*=UTF-8''${encodeURIComponent(nome)}`)
    }
    // O <video> do navegador pede o arquivo em pedaços (Range) para poder
    // avançar e voltar; sem responder em pedaços, o vídeo não deixa pular.
    res.set('Accept-Ranges', 'bytes')
    const pedaco = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '')
    if (pedaco && (pedaco[1] || pedaco[2])) {
      const total = bytes.length
      let inicio = pedaco[1] ? Number(pedaco[1]) : Math.max(0, total - Number(pedaco[2]))
      let fim = pedaco[1] && pedaco[2] ? Math.min(Number(pedaco[2]), total - 1) : total - 1
      if (inicio >= total || inicio > fim) {
        res.set('Content-Range', `bytes */${total}`)
        return res.status(416).end()
      }
      res.status(206).set('Content-Range', `bytes ${inicio}-${fim}/${total}`)
      return res.send(bytes.subarray(inicio, fim + 1))
    }
    res.send(bytes)
  } catch (erro) {
    console.warn('[rotas] não consegui servir uma mídia:', erro.message)
    res.status(404).end()
  }
})

/**
 * Pede ao celular mensagens mais antigas DESTA conversa — por isso sob
 * demanda, uma de cada vez: ao contrário da sincronização inicial, quem
 * decide disparar é a pessoa olhando a conversa, não o sistema sozinho.
 */
rotas.post('/conversas/:id/buscar-antigas', async (req, res) => {
  const conv = estado.conversa(req.params.id)
  if (!conv) return res.status(404).json({ erro: 'Conversa não encontrada.' })
  if (!conv.conexaoId) {
    return res.status(400).json({ erro: 'Esta conversa não é de um número conectado por QR Code.' })
  }
  const antiga = estado
    .mensagens(conv.id)
    .filter((m) => m.waId && m.de !== 'sistema')
    .sort((a, b) => a.em.localeCompare(b.em))[0]
  if (!antiga) return res.status(400).json({ erro: 'Ainda não há nenhuma mensagem aqui para buscar antes dela.' })
  try {
    await conexoes.buscarMensagensAntigas(conv.conexaoId, {
      jid: conv.jid,
      telefone: conv.telefone,
      waId: antiga.waId,
      fromMe: antiga.de !== 'cliente',
      timestampMs: new Date(antiga.em).getTime(),
    })
    res.json({ ok: true })
  } catch (erro) {
    res.status(400).json({ erro: erro.message })
  }
})

/** Marca como lida. */
rotas.post('/conversas/:id/lida', (req, res) => {
  const conv = estado.marcarLida(req.params.id)
  if (!conv) return res.status(404).json({ erro: 'Conversa não encontrada.' })
  res.json(conv)
})

/** Envia uma resposta escrita pela equipe. */
rotas.post('/conversas/:id/mensagens', async (req, res) => {
  const texto = String(req.body?.texto || '').trim()
  if (!texto) return res.status(400).json({ erro: 'Mensagem vazia.' })
  const conv = estado.conversa(req.params.id)
  if (!conv) return res.status(404).json({ erro: 'Conversa não encontrada.' })
  const mensagem = await atendimento.enviarComoAtendente(req.params.id, texto)
  res.json(mensagem)
})

/** Áudio gravado na hora pela tela, em base64 — um recado curto, não espera arquivo grande. */
rotas.post('/conversas/:id/mensagens/audio', async (req, res) => {
  const base64 = String(req.body?.audioBase64 || '')
  const mimetype = String(req.body?.mimetype || 'audio/ogg')
  if (!base64) return res.status(400).json({ erro: 'Áudio vazio.' })
  const conv = estado.conversa(req.params.id)
  if (!conv) return res.status(404).json({ erro: 'Conversa não encontrada.' })
  let bytes
  try {
    bytes = Buffer.from(base64, 'base64')
  } catch {
    return res.status(400).json({ erro: 'Áudio inválido.' })
  }
  if (!bytes.length) return res.status(400).json({ erro: 'Áudio vazio.' })
  try {
    const mensagem = await atendimento.enviarAudioComoAtendente(req.params.id, bytes, mimetype)
    res.json(mensagem)
  } catch (erro) {
    res.status(400).json({ erro: erro.message })
  }
})

/** Edita nome, agente, etiquetas, resumo ou lead. */
rotas.patch('/conversas/:id', (req, res) => {
  const permitido = {}
  const corpo = req.body || {}
  for (const campo of ['nomeContato', 'agenteId', 'etiquetas', 'resumo', 'lead']) {
    if (corpo[campo] !== undefined) permitido[campo] = corpo[campo]
  }
  const conv = estado.atualizarConversa(req.params.id, permitido)
  if (!conv) return res.status(404).json({ erro: 'Conversa não encontrada.' })
  res.json(conv)
})

/** A equipe assume a conversa. */
rotas.post('/conversas/:id/assumir', (req, res) => {
  const conv = estado.conversa(req.params.id)
  if (!conv) return res.status(404).json({ erro: 'Conversa não encontrada.' })
  res.json(atendimento.assumir(req.params.id))
})

/** Devolve a conversa à IA. */
rotas.post('/conversas/:id/devolver', (req, res) => {
  const conv = estado.conversa(req.params.id)
  if (!conv) return res.status(404).json({ erro: 'Conversa não encontrada.' })
  res.json(atendimento.devolverParaIA(req.params.id))
})

/** Marca como resolvida. */
rotas.post('/conversas/:id/resolver', (req, res) => {
  res.json(atendimento.resolver(req.params.id))
})

/** Reabre a conversa. */
rotas.post('/conversas/:id/reabrir', (req, res) => {
  res.json(atendimento.reabrir(req.params.id))
})

/** Pede que o agente responda agora. */
rotas.post('/conversas/:id/responder', async (req, res) => {
  const conv = estado.conversa(req.params.id)
  if (!conv) return res.status(404).json({ erro: 'Conversa não encontrada.' })
  try {
    res.json(await atendimento.responderAgora(req.params.id))
  } catch (erro) {
    res.status(500).json({ erro: erro.message })
  }
})

/** Apaga a conversa. */
rotas.delete('/conversas/:id', (req, res) => {
  estado.apagarConversa(req.params.id)
  res.json({ ok: true })
})

/* ------------------------------------------------------------------ */
/* Conexões (números de WhatsApp por QR Code)                          */
/* ------------------------------------------------------------------ */

// todo mundo vê o estado; o QR (uma credencial) só vai para quem administra
rotas.get('/conexoes', (req, res) => {
  res.json(conexoes.listar({ comQr: req.usuario.papel === 'admin' }))
})

/** Quantas fotos, áudios e documentos deste número estão baixados, na fila ou com falha — e por quê. */
rotas.get('/conexoes/:id/midias', (req, res) => {
  res.json(conexoes.situacaoDasMidias(req.params.id))
})

/** A foto de perfil de um contato. Sem foto (ou sem como buscar agora), 404 — a tela cai para as iniciais. */
rotas.get('/conexoes/:id/foto/:telefone', async (req, res) => {
  try {
    const bytes = await conexoes.obterFotoContato(req.params.id, req.params.telefone)
    if (!bytes) return res.status(404).end()
    res.set('Cache-Control', 'private, max-age=3600')
    res.type('image/jpeg').send(bytes)
  } catch (erro) {
    console.warn('[rotas] não consegui buscar a foto do contato:', erro.message)
    res.status(404).end()
  }
})

/** Conecta um número novo (só quem administra). */
rotas.post('/conexoes', acesso.exigirAdmin, async (req, res, proximo) => {
  try {
    // sincronizar (padrão: sim) pede ao celular o histórico na hora da leitura do QR
    const resultado = await conexoes.criar(req.body?.nome, { sincronizar: req.body?.sincronizar !== false })
    if (resultado.erro) return res.status(400).json({ erro: resultado.erro })
    res.json(resultado.conexao)
  } catch (erro) {
    proximo(erro)
  }
})

/** Renomeia um número (só quem administra). */
rotas.put('/conexoes/:id', acesso.exigirAdmin, (req, res) => {
  const resultado = conexoes.renomear(req.params.id, req.body?.nome)
  if (resultado.erro) {
    return res.status(resultado.erro.includes('encontrada') ? 404 : 400).json({ erro: resultado.erro })
  }
  res.json(resultado.conexao)
})

/** Reconectar um número (ou, com { novoQr: true }, gerar outro QR Code para ele). */
rotas.post('/conexoes/:id/iniciar', acesso.exigirAdmin, async (req, res, proximo) => {
  try {
    if (req.body?.novoQr) {
      const resultado = await conexoes.novoQr(req.params.id)
      if (resultado.erro) return res.status(404).json({ erro: resultado.erro })
      return res.json(resultado.conexao)
    }
    const conexao = await conexoes.iniciar(req.params.id)
    if (!conexao) return res.status(404).json({ erro: 'Conexão não encontrada.' })
    res.json(conexao)
  } catch (erro) {
    proximo(erro)
  }
})

/** Remove um número (só quem administra). */
rotas.delete('/conexoes/:id', acesso.exigirAdmin, async (req, res, proximo) => {
  try {
    const removida = await conexoes.remover(req.params.id)
    if (!removida) return res.status(404).json({ erro: 'Conexão não encontrada.' })
    res.json({ ok: true })
  } catch (erro) {
    proximo(erro)
  }
})

/* ------------------------------------------------------------------ */
/* Agentes                                                             */
/* ------------------------------------------------------------------ */

/** Agentes: listar, criar, editar e apagar. */
rotas.get('/agentes', (req, res) => res.json(estado.agentes()))

rotas.post('/agentes', (req, res) => {
  const dados = limparAgente(req.body || {})
  res.json(estado.salvarAgente(dados))
})

rotas.put('/agentes/:id', (req, res) => {
  const dados = limparAgente({ ...(req.body || {}), id: req.params.id })
  const salvo = estado.salvarAgente(dados)
  if (!salvo) return res.status(404).json({ erro: 'Agente não encontrado.' })
  res.json(salvo)
})

rotas.delete('/agentes/:id', (req, res) => {
  res.json(estado.apagarAgente(req.params.id))
})

/** Ajusta e limita os campos recebidos de um agente. */
function limparAgente(corpo) {
  const dados = { ...corpo }
  if (dados.esforco && !ESFORCOS.includes(dados.esforco)) dados.esforco = 'low'
  if (dados.maxTokens !== undefined) {
    dados.maxTokens = Math.min(4096, Math.max(128, Number(dados.maxTokens) || 1024))
  }
  if (dados.tempoRespostaSegundos !== undefined) {
    const n = Number(dados.tempoRespostaSegundos)
    // vazio, nulo ou inválido = usa o padrão da casa (Ajustes → Espera antes de responder)
    dados.tempoRespostaSegundos =
      dados.tempoRespostaSegundos === null || dados.tempoRespostaSegundos === '' || !Number.isFinite(n)
        ? null
        : Math.min(120, Math.max(0, n))
  }
  if (typeof dados.palavrasChave === 'string') {
    dados.palavrasChave = dados.palavrasChave
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean)
  }
  // o modelo é do projeto, não do formulário
  dados.modelo = MODELO_PADRAO
  return dados
}

/**
 * Banco de provas do agente: conversa de teste que não toca o WhatsApp
 * nem grava histórico. Serve para afinar o texto das instruções.
 */
rotas.post('/agentes/:id/testar', async (req, res) => {
  const agente = estado.agente(req.params.id)
  if (!agente) return res.status(404).json({ erro: 'Agente não encontrado.' })
  if (!temChave()) return res.status(400).json({ erro: 'Falta a chave da API da Anthropic.' })

  const historico = Array.isArray(req.body?.historico) ? req.body.historico : []
  const mensagensApi = historicoParaApi(
    historico.map((m) => ({ de: m.de, texto: m.texto, em: new Date().toISOString() })),
    24,
  )
  if (!mensagensApi.length) return res.status(400).json({ erro: 'Escreva alguma coisa primeiro.' })

  try {
    const resultado = await rodarAgente({
      agente,
      mensagensApi,
      contexto: { nomeContato: 'Visitante', lead: {}, etiquetas: [] },
    })
    res.json(resultado)
  } catch (erro) {
    res.status(500).json({ erro: erro.message })
  }
})

/* ------------------------------------------------------------------ */
/* Ajustes e canal                                                     */
/* ------------------------------------------------------------------ */

/** Ajustes: ler (sem segredos) e gravar. */
rotas.get('/ajustes', (req, res) => res.json(estado.semSegredos()))

rotas.put('/ajustes', (req, res) => {
  const corpo = { ...(req.body || {}) }

  // campo de segredo vazio significa "não mexe", não "apaga"
  if (corpo.anthropicApiKey === '' || corpo.anthropicApiKey == null) delete corpo.anthropicApiKey
  if (corpo.whatsapp) {
    if (!corpo.whatsapp.token) delete corpo.whatsapp.token
    if (!corpo.whatsapp.appSecret) delete corpo.whatsapp.appSecret
  }

  estado.salvarAjustes(corpo)
  res.json(estado.semSegredos())
})

/** Testa a ligação com a API oficial. */
rotas.post('/canal/testar', async (req, res) => {
  res.json(await whatsapp.testarConexao())
})

/** Números do Painel. */
rotas.get('/painel', (req, res) => res.json(estado.indicadores()))

/* ------------------------------------------------------------------ */
/* Equipe (só quem administra)                                         */
/* ------------------------------------------------------------------ */

/** Equipe: lista as pessoas. */
rotas.get('/equipe', acesso.exigirAdmin, (req, res) => {
  res.json(acesso.usuarios().map(acesso.publico))
})

/** A foto de perfil de alguém da equipe. Qualquer pessoa logada pode ver a de um colega. */
rotas.get('/usuarios/:id/foto', (req, res) => {
  const bytes = acesso.obterFoto(req.params.id)
  if (!bytes) return res.status(404).end()
  res.set('Cache-Control', 'private, max-age=3600')
  res.type('image/jpeg')
  res.send(bytes)
})

/** Cadastra uma pessoa. */
rotas.post('/equipe', acesso.exigirAdmin, (req, res) => {
  const corpo = req.body || {}
  const erro = acesso.validarNovo(corpo)
  if (erro) return res.status(400).json({ erro })
  res.json(acesso.criarUsuario(corpo))
})

/** Quem administra manda a pessoa parear o celular de novo (trocou de aparelho, perdeu tudo). */
rotas.post('/equipe/:id/redefinir-2fa', acesso.exigirAdmin, (req, res) => {
  const resultado = acesso.redefinirDuasEtapas(req.params.id)
  if (resultado.erro) return res.status(404).json({ erro: resultado.erro })
  res.json(resultado.usuario)
})

/** Altera nome, papel ou senha. */
rotas.put('/equipe/:id', acesso.exigirAdmin, (req, res) => {
  const corpo = req.body || {}
  const permitido = {}
  for (const campo of ['nome', 'papel', 'senha']) {
    if (corpo[campo] !== undefined) permitido[campo] = corpo[campo]
  }
  const resultado = acesso.atualizarUsuario(req.params.id, permitido)
  if (resultado.erro) return res.status(400).json({ erro: resultado.erro })
  res.json(resultado.usuario)
})

/** Remove uma pessoa (nunca a si mesmo). */
rotas.delete('/equipe/:id', acesso.exigirAdmin, (req, res) => {
  if (req.params.id === req.usuario.id) {
    return res.status(400).json({ erro: 'Você não pode remover a si mesmo. Peça a outra pessoa que administra.' })
  }
  const resultado = acesso.apagarUsuario(req.params.id)
  if (resultado.erro) return res.status(400).json({ erro: resultado.erro })
  res.json(acesso.usuarios().map(acesso.publico))
})
