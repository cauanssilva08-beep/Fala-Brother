/**
 * A tela do dia a dia: todas as conversas do WhatsApp de um lado, a conversa
 * aberta no meio, e a ficha de quem está falando do outro.
 *
 * Regra que organiza tudo aqui: quem escreve à mão assume a conversa. A IA
 * para na hora e só volta quando alguém devolver — porque nada é pior num
 * atendimento do que o robô responder por cima do humano.
 */

import { useEffect, useMemo, useState } from 'react'
import { useLoja } from '../api/estado'
import { api } from '../api/api'
import { Avatar, SeloEstado, Vazio, quando, rotuloEstado, tituloDaConversa } from '../componentes/Base'
import {
  IconeAgentes,
  IconeBusca,
  IconeConversas,
  IconePessoa,
  IconeRelogio,
  IconeResolver,
} from '../componentes/Icones'
import type { Conversa } from '../api/tipos'
import ConversaAberta from './ConversaAberta'
import Ficha from './Ficha'
import { corDoEstado } from './corDoEstado'

// as abas de filtro da lista
type Filtro = 'tudo' | 'fila' | 'ia' | 'minhas' | 'resolvidas'

const FILTROS: { chave: Filtro; nome: string; icone: typeof IconeConversas }[] = [
  { chave: 'tudo', nome: 'Tudo', icone: IconeConversas },
  { chave: 'fila', nome: 'Na fila', icone: IconeRelogio },
  { chave: 'ia', nome: 'Com a IA', icone: IconeAgentes },
  { chave: 'minhas', nome: 'Comigo', icone: IconePessoa },
  { chave: 'resolvidas', nome: 'Resolvidas', icone: IconeResolver },
]

/** Diz se a conversa entra no filtro escolhido. */
function combina(conversa: Conversa, filtro: Filtro) {
  if (filtro === 'tudo') return true
  if (filtro === 'fila') return conversa.estado === 'aguardando'
  if (filtro === 'ia') return conversa.estado === 'ia'
  if (filtro === 'minhas') return conversa.estado === 'humano'
  return conversa.estado === 'resolvida'
}

/** A tela com três colunas: lista, conversa aberta e ficha. */
export default function Conversas() {
  const loja = useLoja()
  const { conversas, agentes, conexoes, digitando } = loja

  const [filtro, setFiltro] = useState<Filtro>('tudo')
  const [busca, setBusca] = useState('')
  const [abertaId, setAbertaId] = useState<string | null>(null)

  // do mais recente para o mais antigo
  const ordenadas = useMemo(
    () => [...conversas].sort((a, b) => b.atualizadaEm.localeCompare(a.atualizadaEm)),
    [conversas],
  )

  // aplica o filtro e a busca
  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return ordenadas.filter((c) => {
      if (!combina(c, filtro)) return false
      if (!termo) return true
      const digitos = termo.replace(/\D/g, '')
      return (
        c.nomeContato.toLowerCase().includes(termo) ||
        (c.nomePerfil || '').toLowerCase().includes(termo) ||
        (digitos !== '' && c.telefone.includes(digitos)) ||
        (c.ultimaMensagem?.texto || '').toLowerCase().includes(termo) ||
        (c.lead?.curso || '').toLowerCase().includes(termo)
      )
    })
  }, [ordenadas, filtro, busca])

  // totais mostrados em cada filtro
  const contas = useMemo(() => {
    const conta = (f: Filtro) => ordenadas.filter((c) => combina(c, f)).length
    return {
      tudo: ordenadas.length,
      fila: conta('fila'),
      ia: conta('ia'),
      minhas: conta('minhas'),
      resolvidas: conta('resolvidas'),
    }
  }, [ordenadas])

  const aberta = conversas.find((c) => c.id === abertaId) || null

  // a primeira conversa da lista abre sozinha: ninguém quer ver tela vazia
  useEffect(() => {
    if (!abertaId && visiveis.length) setAbertaId(visiveis[0].id)
  }, [abertaId, visiveis])

  // abrir uma conversa com mensagens novas marca como lida
  useEffect(() => {
    if (aberta?.naoLidas) {
      api.marcarLida(aberta.id).then(loja.aplicarConversa).catch(() => undefined)
    }
  }, [aberta?.id, aberta?.naoLidas, loja])

  return (
    <div className="atendimento">
      {/* ------------------------- lista ------------------------- */}
      <aside className="lista-conversas">
        <div className="lista-topo">
          <div className="fila">
            <div className="busca crescer">
              <span className="lupa">
                <IconeBusca tamanho={14} />
              </span>
              <input
                placeholder="Buscar nome, telefone ou trecho"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </div>
          </div>

          <div className="filtros">
            {FILTROS.map((f) => (
              <button
                key={f.chave}
                className={filtro === f.chave ? 'ativo' : ''}
                onClick={() => setFiltro(f.chave)}
              >
                <f.icone tamanho={16} />
                <span className="num">{contas[f.chave]}</span>
                <span className="rotulo-filtro">{f.nome}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="rolagem-conversas">
          {visiveis.length === 0 && (
            <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--txt-3)', fontSize: 13 }}>
              {conversas.length === 0
                ? 'Nenhuma conversa ainda. Quando alguém escrever para um número conectado, ela aparece aqui.'
                : 'Nada aqui com esse filtro.'}
            </div>
          )}

          {visiveis.map((c) => {
            const agente = agentes.find((a) => a.id === c.agenteId && !a.triagem)
            return (
              <button
                key={c.id}
                className={`conversa-item ${c.id === abertaId ? 'ativa' : ''}`}
                onClick={() => setAbertaId(c.id)}
              >
                <div className="avatar-estado">
                  <Avatar
                    nome={c.nomeContato}
                    cor={agente?.cor}
                    foto={c.conexaoId && c.telefone ? api.urlFotoContato(c.conexaoId, c.telefone) : undefined}
                  />
                  <span
                    className="ponto-estado-avatar"
                    style={{ background: corDoEstado(c.estado) }}
                    title={rotuloEstado(c.estado)}
                  />
                </div>
                <div className="meio">
                  <div className="nome">
                    {tituloDaConversa(c)}
                    {/* sem nome salvo o título é o número; o nome do perfil acompanha, apagado */}
                    {!c.nomeContato && c.nomePerfil && <span className="perfil"> ~{c.nomePerfil}</span>}
                  </div>
                  <div className="previa">
                    {c.ultimaMensagem ? (
                      <>
                        {c.ultimaMensagem.de !== 'cliente' && (
                          <span className="quem">
                            {c.ultimaMensagem.de === 'agente'
                              ? 'IA: '
                              : c.ultimaMensagem.de === 'atendente'
                                ? 'Você: '
                                : ''}
                          </span>
                        )}
                        {c.ultimaMensagem.texto}
                      </>
                    ) : (
                      'sem mensagens'
                    )}
                  </div>
                  <div className="fila quebra" style={{ marginTop: 3, gap: 4 }}>
                    <SeloEstado estado={c.estado} />
                    {c.lead?.curso && (
                      <span className="etiqueta" style={{ color: agente?.cor, borderColor: agente ? `${agente.cor}55` : undefined }}>
                        {c.lead.curso}
                      </span>
                    )}
                    {/* só mostra o número quando há mais de um: com um só, seria ruído */}
                    {conexoes.length > 1 && c.conexaoId && (
                      <span className="etiqueta" title="Número da escola que recebeu esta conversa">
                        {conexoes.find((x) => x.id === c.conexaoId)?.nome || 'número removido'}
                      </span>
                    )}
                  </div>
                </div>
                <div className="direita">
                  <div className="fila" style={{ gap: 6 }}>
                    {!!c.totalMensagens && <span className="contagem-mensagens">{c.totalMensagens}</span>}
                    <span className="hora">{quando(c.atualizadaEm)}</span>
                  </div>
                  {c.naoLidas > 0 && <span className="bolha-nao-lidas">{c.naoLidas}</span>}
                </div>
              </button>
            )
          })}
        </div>
      </aside>

      {/* ------------------------- conversa ------------------------- */}
      {aberta ? (
        <ConversaAberta
          key={aberta.id}
          conversa={aberta}
          digitando={digitando.has(aberta.id)}
        />
      ) : (
        <div className="conversa" style={{ display: 'grid', placeItems: 'center' }}>
          <Vazio
            solto
            simbolo={<IconeConversas tamanho={40} />}
            titulo="Nenhuma conversa aberta"
            texto={
              conexoes.length === 0
                ? 'Conecte um número de WhatsApp em Conexões. Assim que alguém escrever para ele, a conversa aparece aqui e um agente responde sozinho.'
                : 'Assim que alguém escrever para um número da escola, a conversa aparece aqui e um agente responde sozinho.'
            }
          />
        </div>
      )}

      {/* ------------------------- ficha ------------------------- */}
      {aberta && <Ficha conversa={aberta} />}
    </div>
  )
}
