/** A conversa aberta: cabeçalho com as ações, as mensagens e a caixa de envio. */
import React, { useEffect, useRef, useState } from 'react'
import { useLoja } from '../api/estado'
import { api } from '../api/api'
import { Avatar, SeloEstado, dia, telefoneBonito, tituloDaConversa } from '../componentes/Base'
import {
  IconeAgentes,
  IconeDevolver,
  IconeEnviar,
  IconeFaisca,
  IconeMicrofone,
  IconeResolver,
  IconeTransferir,
} from '../componentes/Icones'
import type { Conversa } from '../api/tipos'
import Balao from './Balao'
import GravadorDeAudio, { blobParaBase64 } from './GravadorDeAudio'

/**
 * Memoizada: sem isso, qualquer novidade em tempo real em OUTRA conversa —
 * mensagem de outro cliente, agenda de agentes, etc. — reconstruía esta tela
 * inteira e, no meio do caminho, cortava um áudio que estivesse tocando.
 * Com React.memo, só re-renderiza quando a própria conversa aberta muda.
 */
const ConversaAberta = React.memo(function ConversaAberta({
  conversa,
  digitando,
}: {
  conversa: Conversa
  digitando: boolean
}) {
  const loja = useLoja()
  const { mensagens, carregando } = loja.usarMensagens(conversa.id)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [gravando, setGravando] = useState(false)
  const fim = useRef<HTMLDivElement>(null)
  const painelMensagens = useRef<HTMLDivElement>(null)

  const agente = loja.agentes.find((a) => a.id === conversa.agenteId)
  const conexao = conversa.conexaoId ? loja.conexoes.find((c) => c.id === conversa.conexaoId) : null

  // por onde a resposta sairia — e por que talvez não saia
  const avisoDeCanal = conversa.conexaoId
    ? !conexao
      ? 'O número desta conversa foi removido — o que você escrever aqui não será enviado.'
      : conexao.estado !== 'conectada'
        ? `O número "${conexao.nome}" está desconectado — o que você escrever não será enviado. Reconecte em Conexões.`
        : null
    : loja.canal.whatsappConfigurado
      ? null
      : 'Esta conversa não está ligada a um número conectado — o que você escrever não será enviado.'

  // Rola para a mensagem mais nova sozinho só se a pessoa já estava perto do
  // fim — senão, alguém ouvindo um áudio mais acima (ou lendo o histórico)
  // seria arrastado para baixo a cada mensagem nova, em qualquer conversa.
  useEffect(() => {
    const painel = painelMensagens.current
    const pertoDoFim = !painel || painel.scrollHeight - painel.scrollTop - painel.clientHeight < 140
    if (pertoDoFim) fim.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [mensagens.length, digitando])

  // envia o texto digitado
  async function enviar() {
    const limpo = texto.trim()
    if (!limpo || enviando) return
    setEnviando(true)
    try {
      await api.responderComoAtendente(conversa.id, limpo)
      setTexto('')
    } catch (erro) {
      loja.avisar(erro instanceof Error ? erro.message : 'Não consegui enviar.', 'erro')
    } finally {
      setEnviando(false)
    }
  }

  // envia o áudio gravado
  async function enviarAudioGravado(blob: Blob, mimetype: string) {
    setEnviando(true)
    try {
      const base64 = await blobParaBase64(blob)
      await api.enviarAudio(conversa.id, base64, mimetype)
    } catch (erro) {
      loja.avisar(erro instanceof Error ? erro.message : 'Não consegui enviar o áudio.', 'erro')
    } finally {
      setEnviando(false)
    }
  }

  // executa uma ação do cabeçalho e avisa o resultado
  async function comando(acao: () => Promise<Conversa>, aviso: string) {
    try {
      loja.aplicarConversa(await acao())
      loja.avisar(aviso, 'ok')
    } catch (erro) {
      loja.avisar(erro instanceof Error ? erro.message : 'Não deu certo.', 'erro')
    }
  }

  return (
    <section className="conversa">
      {/* cabeçalho: quem é a pessoa e ações da conversa */}
      <header className="conversa-topo">
        <Avatar
          nome={conversa.nomeContato}
          foto={conversa.conexaoId && conversa.telefone ? api.urlFotoContato(conversa.conexaoId, conversa.telefone) : undefined}
        />
        <div className="dados">
          <div className="nome">
            {tituloDaConversa(conversa)}
            {!conversa.nomeContato && conversa.nomePerfil && <span className="perfil"> ~{conversa.nomePerfil}</span>}
          </div>
          <div className="sob">
            <span>{telefoneBonito(conversa.telefone) || 'número oculto pelo WhatsApp'}</span>
            {conexao && (
              <>
                <span>·</span>
                <span title="Número da escola que atende esta conversa">{conexao.nome}</span>
              </>
            )}
            {agente && (
              <>
                <span>·</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <IconeAgentes tamanho={12} /> {agente.nome}
                </span>
              </>
            )}
          </div>
        </div>

        <SeloEstado estado={conversa.estado} />

        <div className="fila" style={{ gap: 4 }}>
          {conversa.estado !== 'humano' ? (
            <button
              className="btn pequeno"
              onClick={() => comando(() => api.assumir(conversa.id), 'Você assumiu. A IA está pausada nesta conversa.')}
              title="Pausa a IA e passa a conversa para você"
            >
              <IconeTransferir tamanho={14} /> Assumir
            </button>
          ) : (
            <button
              className="btn pequeno"
              onClick={() => comando(() => api.devolver(conversa.id), 'Devolvido para o atendimento automático.')}
              title="A IA volta a responder esta conversa"
            >
              <IconeDevolver tamanho={14} /> Devolver à IA
            </button>
          )}

          <button
            className="btn pequeno fantasma"
            onClick={() => comando(() => api.responderComIA(conversa.id), 'Pedido enviado ao agente.')}
            title="Faz o agente responder agora, sem esperar"
          >
            <IconeFaisca tamanho={14} /> Responder com IA
          </button>

          {conversa.estado !== 'resolvida' ? (
            <button
              className="btn-icone"
              onClick={() => comando(() => api.resolver(conversa.id), 'Conversa marcada como resolvida.')}
              title="Marcar como resolvida"
            >
              <IconeResolver tamanho={16} />
            </button>
          ) : (
            <button
              className="btn pequeno fantasma"
              onClick={() => comando(() => api.reabrir(conversa.id), 'Conversa reaberta.')}
            >
              Reabrir
            </button>
          )}
        </div>
      </header>

      {/* histórico de mensagens */}
      <div className="mensagens" ref={painelMensagens}>
        {carregando && (
          <div style={{ textAlign: 'center', color: 'var(--txt-3)', fontSize: 12.5, padding: 20 }}>
            carregando o histórico…
          </div>
        )}

        {!carregando && conversa.conexaoId && mensagens.length > 0 && (
          <BotaoBuscarAntigas conversaId={conversa.id} />
        )}

        {mensagens.map((m, i) => (
          <React.Fragment key={m.id}>
            {(i === 0 || dia(mensagens[i - 1].em) !== dia(m.em)) && (
              <div className="separador-dia">{dia(m.em)}</div>
            )}
            <Balao mensagem={m} nomeAgente={loja.agentes.find((a) => a.id === m.agenteId)?.nome} />
          </React.Fragment>
        ))}

        {digitando && (
          <div className="digitando">
            <i />
            <i />
            <i />
            <span style={{ marginLeft: 4 }}>o agente está escrevendo</span>
          </div>
        )}

        <div ref={fim} />
      </div>

      {/* caixa de envio: avisos, texto e áudio */}
      <div className="caixa-envio">
        {conversa.estado !== 'humano' && (
          <div className="aviso-ia">
            <IconeAgentes tamanho={14} />
            Esta conversa está no automático. Se você escrever, assume o atendimento e a IA pausa.
          </div>
        )}
        {avisoDeCanal && (
          <div className="aviso-ia" style={{ borderColor: 'rgba(var(--amarelo-rgb),.3)', background: 'var(--amarelo-fundo)', color: 'var(--amarelo)' }}>
            {avisoDeCanal}
          </div>
        )}
        {gravando ? (
          <GravadorDeAudio
            podeGravar={!avisoDeCanal}
            onCancelar={() => setGravando(false)}
            onEnviar={async (blob, mimetype) => {
              setGravando(false)
              await enviarAudioGravado(blob, mimetype)
            }}
          />
        ) : (
          <div className="linha">
            <textarea
              placeholder="Escreva sua resposta…  (Enter envia, Shift+Enter quebra linha)"
              value={texto}
              rows={1}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  enviar()
                }
              }}
            />
            {texto.trim() ? (
              <button className="enviar" onClick={enviar} disabled={enviando} title="Enviar">
                <IconeEnviar tamanho={18} />
              </button>
            ) : (
              <button
                className="enviar"
                onClick={() => setGravando(true)}
                disabled={enviando || Boolean(avisoDeCanal)}
                title="Gravar áudio"
              >
                <IconeMicrofone tamanho={18} />
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  )
})

/**
 * Pede ao celular mensagens mais antigas DESTA conversa — uma de cada vez,
 * sob clique. A resposta não é na hora: se o celular tiver mais para mandar,
 * elas chegam em instantes pelo tempo real, como qualquer mensagem nova.
 */
function BotaoBuscarAntigas({ conversaId }: { conversaId: string }) {
  const loja = useLoja()
  const [buscando, setBuscando] = useState(false)

  async function buscar() {
    setBuscando(true)
    try {
      await api.buscarMensagensAntigas(conversaId)
      loja.avisar('Pedido enviado. Se o celular tiver mensagens mais antigas, elas aparecem em instantes.', 'ok')
    } catch (erro) {
      loja.avisar(erro instanceof Error ? erro.message : 'Não consegui pedir mais mensagens.', 'erro')
    } finally {
      setBuscando(false)
    }
  }

  return (
    <div style={{ textAlign: 'center', padding: '4px 0 14px' }}>
      <button className="btn pequeno fantasma" onClick={buscar} disabled={buscando}>
        {buscando ? 'Buscando…' : 'Buscar mensagens mais antigas'}
      </button>
    </div>
  )
}

export default ConversaAberta
