/** A ficha lateral: quem é a pessoa, etiquetas, interesse e qual agente responde. */
import { useState } from 'react'
import { useLoja } from '../api/estado'
import { api } from '../api/api'
import { Avatar, Campo, ETAPAS_LEAD, rotuloEstado, telefoneBonito } from '../componentes/Base'
import { IconeCopiar, IconeFechar, IconeLixeira, IconeMais } from '../componentes/Icones'
import type { Conversa } from '../api/tipos'
import { corDoEstado } from './corDoEstado'

/** Ficha lateral da pessoa; cada alteração é salva na hora. */
export default function Ficha({ conversa }: { conversa: Conversa }) {
  const loja = useLoja()
  const agente = loja.agentes.find((a) => a.id === conversa.agenteId)
  const especialista = agente && !agente.triagem ? agente : null
  const conexaoDaConversa = conversa.conexaoId ? loja.conexoes.find((c) => c.id === conversa.conexaoId) : null
  const [novaEtiqueta, setNovaEtiqueta] = useState('')
  const [editandoEtiqueta, setEditandoEtiqueta] = useState(false)

  // grava uma alteração da conversa
  async function mudar(mudancas: Partial<Conversa>) {
    try {
      loja.aplicarConversa(await api.atualizarConversa(conversa.id, mudancas))
    } catch (erro) {
      loja.avisar(erro instanceof Error ? erro.message : 'Não consegui salvar.', 'erro')
    }
  }

  // copia o telefone
  async function copiarNumero() {
    try {
      await navigator.clipboard.writeText(conversa.telefone)
      loja.avisar('Número copiado.', 'ok')
    } catch {
      loja.avisar('Não consegui copiar — copie direto da tela.', 'erro')
    }
  }

  // etiquetas: incluir e remover
  function adicionarEtiqueta() {
    const limpa = novaEtiqueta.trim()
    setNovaEtiqueta('')
    setEditandoEtiqueta(false)
    if (!limpa || conversa.etiquetas.includes(limpa)) return
    mudar({ etiquetas: [...conversa.etiquetas, limpa] })
  }

  function removerEtiqueta(etiqueta: string) {
    mudar({ etiquetas: conversa.etiquetas.filter((e) => e !== etiqueta) })
  }

  return (
    <aside className="ficha">
      {/* foto, nome e telefone */}
      <div className="ficha-perfil">
        <div className="avatar-estado grande">
          <Avatar
            nome={conversa.nomeContato}
            cor={especialista?.cor}
            foto={conversa.conexaoId && conversa.telefone ? api.urlFotoContato(conversa.conexaoId, conversa.telefone) : undefined}
          />
          <span className="ponto-estado-avatar" style={{ background: corDoEstado(conversa.estado) }} title={rotuloEstado(conversa.estado)} />
        </div>
        <input
          className="ficha-nome"
          value={conversa.nomeContato}
          onChange={(e) => mudar({ nomeContato: e.target.value })}
          placeholder="Como a pessoa se chama"
        />
        {conversa.telefone && (
          <>
            <div className="ficha-telefone mono">
              {conversa.telefone.startsWith('55') && '🇧🇷 '}
              {telefoneBonito(conversa.telefone)}
            </div>
            <button className="btn pequeno fantasma" onClick={copiarNumero}>
              <IconeCopiar tamanho={13} /> Copiar número
            </button>
          </>
        )}
      </div>

      <div className="bloco">
        {conexaoDaConversa && (
          <div className="par">
            <span>Atendida por</span>
            <strong>{conexaoDaConversa.nome}</strong>
          </div>
        )}
        <div className="par">
          <span>Primeira vez</span>
          <strong>{new Date(conversa.criadaEm).toLocaleDateString('pt-BR')}</strong>
        </div>
      </div>

      <div className="bloco">
        {/* etiquetas */}
        <div className="rotulo">Etiquetas</div>
        <div className="fila quebra" style={{ gap: 6 }}>
          {conversa.etiquetas.map((e) => (
            <span key={e} className="etiqueta" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              {e}
              <button
                onClick={() => removerEtiqueta(e)}
                title="Remover"
                style={{ display: 'inline-flex', color: 'inherit', opacity: 0.7 }}
              >
                <IconeFechar tamanho={9} />
              </button>
            </span>
          ))}
          {editandoEtiqueta ? (
            <input
              autoFocus
              value={novaEtiqueta}
              onChange={(e) => setNovaEtiqueta(e.target.value)}
              onBlur={adicionarEtiqueta}
              onKeyDown={(e) => e.key === 'Enter' && adicionarEtiqueta()}
              placeholder="nome da etiqueta"
              style={{ width: 110, height: 24, fontSize: 12, padding: '0 8px' }}
            />
          ) : (
            <button
              className="etiqueta"
              onClick={() => setEditandoEtiqueta(true)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 3, cursor: 'pointer' }}
            >
              <IconeMais tamanho={10} /> Adicionar
            </button>
          )}
        </div>
      </div>

      <div className="bloco">
        {/* curso de interesse e etapa do funil */}
        <div className="rotulo">Interesse</div>
        <Campo rotulo="Curso">
          <select
            value={conversa.lead?.curso || ''}
            onChange={(e) => mudar({ lead: { ...conversa.lead, curso: e.target.value } })}
          >
            <option value="">— ainda não sei —</option>
            {loja.agentes
              .filter((a) => !a.triagem)
              .map((a) => (
                <option key={a.id} value={a.nome}>
                  {a.nome}
                </option>
              ))}
          </select>
        </Campo>
        <Campo rotulo="Etapa" dica="Fechar matrícula ou marcar como perdido é sempre uma decisão da equipe, nunca da IA.">
          <select
            value={conversa.lead?.etapa || 'novo'}
            onChange={(e) => mudar({ lead: { ...conversa.lead, etapa: e.target.value } })}
          >
            {ETAPAS_LEAD.map((e) => (
              <option key={e.valor} value={e.valor}>
                {e.nome}
              </option>
            ))}
          </select>
        </Campo>
        {conversa.lead?.anotacao && (
          <div style={{ fontSize: 12.5, color: 'var(--txt-2)', lineHeight: 1.5, marginTop: 2 }}>
            {conversa.lead.anotacao}
          </div>
        )}
      </div>

      <div className="bloco">
        {/* agente responsável */}
        <div className="rotulo">Quem responde</div>
        <Campo rotulo="Agente" dica="Trocar aqui vale a partir da próxima mensagem.">
          <select value={conversa.agenteId || ''} onChange={(e) => mudar({ agenteId: e.target.value || null })}>
            <option value="">— escolher sozinho —</option>
            {loja.agentes
              .filter((a) => a.ativo)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nome}
                </option>
              ))}
          </select>
        </Campo>
        {agente?.papel && (
          <div style={{ fontSize: 11.5, color: 'var(--txt-3)' }}>{agente.papel}</div>
        )}
      </div>

      {/* motivo da transferência para a equipe */}
      {conversa.resumo && (
        <div className="bloco">
          <div className="rotulo">Por que veio para você</div>
          <div style={{ fontSize: 12.5, color: 'var(--txt-2)', lineHeight: 1.55 }}>{conversa.resumo}</div>
        </div>
      )}

      {/* dados do curso do agente */}
      {especialista && (
        <div className="bloco">
          <div className="rotulo">Ficha do curso</div>
          {especialista.investimento && (
            <div className="par">
              <span>Investimento</span>
              <strong>{especialista.investimento}</strong>
            </div>
          )}
          {especialista.duracao && (
            <div className="par">
              <span>Duração</span>
              <strong>{especialista.duracao}</strong>
            </div>
          )}
          {especialista.formato && (
            <div className="par">
              <span>Formato</span>
              <strong>{especialista.formato}</strong>
            </div>
          )}
        </div>
      )}

      <div className="bloco">
        <button
          className="btn fantasma perigo"
          onClick={async () => {
            if (!confirm('Apagar esta conversa e todo o histórico dela?')) return
            await api.apagarConversa(conversa.id)
            loja.avisar('Conversa apagada.', 'ok')
          }}
        >
          <IconeLixeira tamanho={14} /> Apagar conversa
        </button>
      </div>
    </aside>
  )
}
