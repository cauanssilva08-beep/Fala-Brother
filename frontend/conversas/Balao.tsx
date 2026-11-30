/** Um balão de mensagem (ou um aviso do sistema no meio da conversa). */
import React from 'react'
import { hora } from '../componentes/Base'
import { IconeAgentes, IconePessoa } from '../componentes/Icones'
import type { Mensagem } from '../api/tipos'
import Anexo from './Anexo'

/**
 * Memoizada pelo mesmo motivo da conversa: uma mensagem que só teve o status
 * atualizado (entregue → lida) trocava de objeto e reconstruía o balão —
 * incluindo o áudio, se fosse o caso. Com React.memo, balões de mensagens que
 * não mudaram nem chegam a re-renderizar.
 */
const Balao = React.memo(function Balao({
  mensagem,
  nomeAgente,
}: {
  mensagem: Mensagem
  nomeAgente?: string
}) {
  if (mensagem.de === 'sistema') {
    const classe =
      mensagem.tipo === 'erro' ? 'erro' : mensagem.tipo === 'transferencia' ? 'transferencia' : ''
    return <div className={`aviso-sistema ${classe}`}>{mensagem.texto}</div>
  }

  const nosso = mensagem.de !== 'cliente'
  const figurinha = mensagem.anexo?.tipo === 'figurinha'

  return (
    <div
      className={`balao ${nosso ? 'nosso' : 'cliente'} ${mensagem.de === 'atendente' ? 'atendente' : ''} ${figurinha ? 'sem-moldura' : ''}`}
    >
      {nosso && !figurinha && (
        <div className="quem">
          {mensagem.de === 'agente' ? (
            <>
              <IconeAgentes tamanho={11} /> {nomeAgente || 'Agente'}
            </>
          ) : (
            <>
              <IconePessoa tamanho={11} /> Você
            </>
          )}
        </div>
      )}
      {mensagem.anexo ? <Anexo mensagem={mensagem} /> : mensagem.texto}
      <div className="rodape-balao">
        {mensagem.uso && (
          <span title="Tokens usados nesta resposta" className="mono">
            {mensagem.uso.entrada + mensagem.uso.saida} tk
          </span>
        )}
        {mensagem.status === 'falhou' && <span className="falha">falhou: {mensagem.erro}</span>}
        {(mensagem.status === 'read' || mensagem.status === 'delivered') && (
          <span className="entregue">{mensagem.status === 'read' ? 'lida' : 'entregue'}</span>
        )}
        <span>{hora(mensagem.em)}</span>
      </div>
    </div>
  )
})

export default Balao
