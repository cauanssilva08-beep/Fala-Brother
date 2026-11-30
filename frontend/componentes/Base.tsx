/** Peças reaproveitadas em várias telas. */
import React from 'react'
import { IconeFechar, IconePessoa } from './Icones'
import type { EstadoConversa } from '../api/tipos'

/* ------------------------------------------------------------------ */
/* Formulário                                                          */
/* ------------------------------------------------------------------ */

/** Rótulo, controle e dica de um campo de formulário. */
export function Campo({
  rotulo,
  dica,
  children,
}: {
  rotulo: string
  dica?: string
  children: React.ReactNode
}) {
  return (
    <div className="campo">
      <label>{rotulo}</label>
      {children}
      {dica && <div className="dica">{dica}</div>}
    </div>
  )
}

/** Chave de ligar e desligar. */
export function Interruptor({
  ligado,
  aoMudar,
  children,
}: {
  ligado: boolean
  aoMudar: (v: boolean) => void
  children: React.ReactNode
}) {
  return (
    <label className="interruptor">
      <input type="checkbox" checked={ligado} onChange={(e) => aoMudar(e.target.checked)} />
      {children}
    </label>
  )
}

/** Botões em grupo para escolher uma opção. */
export function Opcoes<T extends string>({
  valor,
  opcoes,
  aoMudar,
}: {
  valor: T
  opcoes: { valor: T; nome: string }[]
  aoMudar: (v: T) => void
}) {
  return (
    <div className="opcoes">
      {opcoes.map((o) => (
        <button
          key={o.valor}
          type="button"
          className={valor === o.valor ? 'ativo' : ''}
          onClick={() => aoMudar(o.valor)}
        >
          {o.nome}
        </button>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */

/** Janela sobre a tela; fecha com Esc ou clicando fora. */
export function Modal({
  titulo,
  subtitulo,
  largo,
  aoFechar,
  rodape,
  children,
}: {
  titulo: string
  subtitulo?: string
  largo?: boolean
  aoFechar: () => void
  rodape?: React.ReactNode
  children: React.ReactNode
}) {
  React.useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') aoFechar()
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [aoFechar])

  return (
    <div className="cortina" onMouseDown={(e) => e.target === e.currentTarget && aoFechar()}>
      <div className={`modal ${largo ? 'largo' : ''}`} role="dialog" aria-modal="true">
        <div className="modal-topo">
          <div>
            <h3>{titulo}</h3>
            {subtitulo && (
              <div style={{ fontSize: 12, color: 'var(--txt-3)', marginTop: 2 }}>{subtitulo}</div>
            )}
          </div>
          <button className="btn-icone" onClick={aoFechar} title="Fechar (Esc)">
            <IconeFechar tamanho={16} />
          </button>
        </div>
        <div className="modal-corpo">{children}</div>
        {rodape && <div className="modal-rodape">{rodape}</div>}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Diversos                                                            */
/* ------------------------------------------------------------------ */

/** Aviso para quando não há nada a mostrar. */
export function Vazio({
  simbolo,
  titulo,
  texto,
  acao,
  solto,
}: {
  simbolo?: React.ReactNode
  titulo: string
  texto?: string
  acao?: React.ReactNode
  solto?: boolean
}) {
  return (
    <div className={`vazio ${solto ? 'solto' : ''}`}>
      {simbolo && <div className="simbolo">{simbolo}</div>}
      <h3>{titulo}</h3>
      {texto && <p>{texto}</p>}
      {acao}
    </div>
  )
}

/**
 * O círculo da pessoa: a foto de perfil do WhatsApp quando existe, senão as
 * duas primeiras letras do nome. `foto` é opcional — nem toda conversa tem de
 * onde buscar (API oficial, por exemplo) — e se a imagem falhar (perfil
 * privado, link vencido) cai para as iniciais sozinho, sem piscar erro.
 */
export function Avatar({
  nome,
  cor,
  pequeno,
  foto,
}: {
  nome: string
  cor?: string
  pequeno?: boolean
  foto?: string
}) {
  const [fotoFalhou, setFotoFalhou] = React.useState(false)
  // mudou o endereço da foto (ex.: acabou de trocar) — vale tentar de novo
  React.useEffect(() => setFotoFalhou(false), [foto])
  const iniciais = (nome || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()

  if (foto && !fotoFalhou) {
    return (
      <div className={`avatar ${pequeno ? 'pequeno' : ''}`}>
        <img
          src={foto}
          alt=""
          onError={() => setFotoFalhou(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }}
        />
      </div>
    )
  }

  return (
    <div className={`avatar ${pequeno ? 'pequeno' : ''}`} style={cor ? { background: cor } : undefined}>
      {/* sem nome (só o número): a silhueta, como o próprio WhatsApp — "5" de "5511…" não é inicial */}
      {iniciais || <IconePessoa tamanho={pequeno ? 14 : 18} />}
    </div>
  )
}

/** Nome e cor de cada estado de conversa. */
const ESTADOS: Record<EstadoConversa, { nome: string; classe: string }> = {
  aguardando: { nome: 'Aguardando', classe: 'amarela' },
  ia: { nome: 'Com a IA', classe: 'dourada' },
  humano: { nome: 'Com você', classe: 'azul' },
  resolvida: { nome: 'Resolvida', classe: 'verde' },
}

/** Etiqueta colorida com o estado da conversa. */
export function SeloEstado({ estado }: { estado: EstadoConversa }) {
  const e = ESTADOS[estado] || ESTADOS.aguardando
  return <span className={`etiqueta ${e.classe}`}>{e.nome}</span>
}

/** Nome legível do estado da conversa. */
export function rotuloEstado(estado: EstadoConversa) {
  return (ESTADOS[estado] || ESTADOS.aguardando).nome
}

/**
 * Etapas do funil de interesse de um lead. "matriculado" e "perdido" são as
 * duas únicas que só uma pessoa da equipe marca — o agente de IA nunca fecha
 * matrícula nem desiste de um lead por conta própria (ver claude.js).
 */
const ETAPAS: Record<string, { nome: string; classe: string }> = {
  novo: { nome: 'Chegou agora', classe: 'azul' },
  curioso: { nome: 'Curioso', classe: 'azul' },
  interessado: { nome: 'Interessado', classe: 'amarela' },
  quer_visitar: { nome: 'Quer visitar', classe: 'amarela' },
  quer_matricular: { nome: 'Quer matricular', classe: 'dourada' },
  matriculado: { nome: 'Matriculado', classe: 'verde' },
  perdido: { nome: 'Perdido', classe: 'vermelha' },
}

/** Lista das etapas do funil, para menus de escolha. */
export const ETAPAS_LEAD = Object.entries(ETAPAS).map(([valor, e]) => ({ valor, nome: e.nome }))

/** Nome legível da etapa do lead. */
export function rotuloEtapa(etapa?: string) {
  return (ETAPAS[etapa || 'novo'] || ETAPAS.novo).nome
}

/** Cor da etapa do lead. */
export function classeEtapa(etapa?: string) {
  return (ETAPAS[etapa || 'novo'] || ETAPAS.novo).classe
}

/** Etiqueta colorida com a etapa do lead. */
export function SeloEtapa({ etapa }: { etapa?: string }) {
  return <span className={`etiqueta ${classeEtapa(etapa)}`}>{rotuloEtapa(etapa)}</span>
}

/**
 * A visão simples de "quem é essa pessoa" para a tela de Contatos: cliente
 * (já matriculou) ou lead (ainda não). É a mesma etapa do funil — "cliente"
 * é só como a etapa "matriculado" aparece fora do Dashboard, com um nome que
 * qualquer um da equipe entende de cara.
 */
export function ehCliente(conversa: { lead?: { etapa?: string } }) {
  return conversa.lead?.etapa === 'matriculado'
}

/** Etiqueta "Cliente" ou "Lead". */
export function SeloTipoContato({ conversa }: { conversa: { lead?: { etapa?: string } } }) {
  return ehCliente(conversa) ? (
    <span className="etiqueta azul">Cliente</span>
  ) : (
    <span className="etiqueta laranja">Lead</span>
  )
}

/* ------------------------------------------------------------------ */
/* Datas e texto                                                       */
/* ------------------------------------------------------------------ */

/** Hora no formato 14:20. */
export function hora(iso: string) {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

/** "Hoje", "Ontem" ou a data, para separar os dias da conversa. */
export function dia(iso: string) {
  const d = new Date(iso)
  const hoje = new Date()
  const ontem = new Date(hoje)
  ontem.setDate(hoje.getDate() - 1)

  if (d.toDateString() === hoje.toDateString()) return 'Hoje'
  if (d.toDateString() === ontem.toDateString()) return 'Ontem'
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' })
}

/** "agora", "há 5 min", "14:20", "12/09" — o que couber na lista. */
export function quando(iso: string) {
  const d = new Date(iso)
  const minutos = Math.floor((Date.now() - d.getTime()) / 60000)
  if (minutos < 1) return 'agora'
  if (minutos < 60) return `${minutos} min`
  const hoje = new Date()
  if (d.toDateString() === hoje.toDateString()) return hora(iso)
  const ontem = new Date(hoje)
  ontem.setDate(hoje.getDate() - 1)
  if (d.toDateString() === ontem.toDateString()) return 'ontem'
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}

/**
 * O título de uma conversa: o nome do contato como está salvo no celular e,
 * se a pessoa não está na agenda, o NÚMERO. (O nome que ela mesma pôs no
 * perfil acompanha, mas não vira título — ver `NomeDaConversa`.)
 */
export function tituloDaConversa(c: { nomeContato: string; telefone: string }) {
  return c.nomeContato || telefoneBonito(c.telefone) || 'Número oculto'
}

/**
 * DDD + número brasileiro já sem o 55: "81 99570-2494".
 *
 * Conta de WhatsApp antiga guarda o celular SEM o 9 da frente (é como o
 * número era antes de 2016): 558195702494 em vez de 5581995702494. Celular
 * brasileiro começa com 6, 7, 8 ou 9 — nesse caso o 9 volta na tela, que é o
 * número que a pessoa reconhece e disca. Fixo (começa com 2 a 5) fica com 8
 * dígitos. Só muda o que aparece; o número guardado continua o do WhatsApp.
 */
function nacionalBonito(nacional: string) {
  const ddd = nacional.slice(0, 2)
  let numero = nacional.slice(2)
  if (numero.length === 8 && /^[6-9]/.test(numero)) numero = `9${numero}`
  if (numero.length === 9) return `${ddd} ${numero.slice(0, 5)}-${numero.slice(5)}`
  if (numero.length === 8) return `${ddd} ${numero.slice(0, 4)}-${numero.slice(4)}`
  return `${ddd} ${numero}`
}

/**
 * Número legível a partir do que o WhatsApp guarda:
 * 5581995702494 e 558195702494 → +55 81 99570-2494;
 * 558132221234 → +55 81 3222-1234; 14155552671 → +1 415 555-2671.
 */
export function telefoneBonito(bruto: string) {
  const so = String(bruto || '').replace(/\D/g, '')
  if (!so) return bruto

  // Brasil: 55 + DDD (2) + 8 ou 9 dígitos
  if (so.startsWith('55') && (so.length === 12 || so.length === 13)) {
    return `+55 ${nacionalBonito(so.slice(2))}`
  }
  // sem o 55: DDD + número (como alguém digitou à mão). Celular com 11
  // dígitos tem o 9 logo depois do DDD — é o que separa de um número dos EUA.
  if (so.length === 10 || (so.length === 11 && so[2] === '9')) return nacionalBonito(so)

  // EUA/Canadá: 1 + 10 dígitos
  if (so.startsWith('1') && so.length === 11) {
    return `+1 ${so.slice(1, 4)} ${so.slice(4, 7)}-${so.slice(7)}`
  }
  // outro país: não dá para saber onde termina o código do país —
  // mostra inteiro, com um espaço antes dos 4 últimos, sem inventar separação errada
  if (so.length >= 8 && so.length <= 15) return `+${so.slice(0, -4)} ${so.slice(-4)}`
  return bruto
}
