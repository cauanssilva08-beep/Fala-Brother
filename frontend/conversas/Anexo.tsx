/** A mídia de uma mensagem (imagem, vídeo, áudio, documento, contato) e o player de áudio. */
import React, { useCallback, useEffect, useState, useRef } from 'react'
import { api } from '../api/api'
import { IconeCopiar, IconeDocumento, IconePessoa } from '../componentes/Icones'
import type { Mensagem } from '../api/tipos'

/**
 * A legenda que vale a pena mostrar de novo embaixo da mídia: se a pessoa
 * escreveu algo junto (`[imagem] bom dia`), mostra só "bom dia" — o aviso
 * padrão sem legenda ("[a pessoa mandou uma imagem]") já virou a imagem.
 */
function legendaVisivel(texto: string, tipo: string) {
  const comLegenda = `[${tipo}] `
  return texto.startsWith(comLegenda) ? texto.slice(comLegenda.length) : ''
}

/** Nome de cada tipo de arquivo, para os avisos. */
const NOME_DO_TIPO: Record<string, string> = {
  imagem: 'Imagem',
  video: 'Vídeo',
  audio: 'Áudio',
  documento: 'Documento',
  figurinha: 'Figurinha',
}

/**
 * O arquivo não chegou ao servidor (o WhatsApp não liberou, o celular não
 * reenviou, ou ainda está baixando). Em vez de sumir no meio do texto, diz
 * isso com todas as letras e deixa tentar de novo — tentar de novo faz o
 * servidor pedir o arquivo ao WhatsApp outra vez.
 */
function AnexoIndisponivel({
  mensagem,
  aoTentarDeNovo,
}: {
  mensagem: Mensagem
  aoTentarDeNovo: () => void
}) {
  const tipo = mensagem.anexo?.tipo || ''
  const legenda = legendaVisivel(mensagem.texto, tipo === 'video' ? 'vídeo' : tipo)
  return (
    <div className="anexo-indisponivel">
      <div className="fila" style={{ gap: 8 }}>
        <IconeDocumento tamanho={18} />
        <span className="crescer">
          {NOME_DO_TIPO[tipo] || 'Arquivo'}
          {mensagem.anexo?.nomeArquivo ? `: ${mensagem.anexo.nomeArquivo}` : ''} — não consegui carregar o arquivo
        </span>
      </div>
      <button type="button" className="btn pequeno fantasma" style={{ marginTop: 6 }} onClick={aoTentarDeNovo}>
        Tentar de novo
      </button>
      {legenda && <div style={{ marginTop: 6 }}>{legenda}</div>}
    </div>
  )
}

/**
 * Imagem, vídeo, figurinha, áudio, documento e contato de verdade — os
 * arquivos são baixados do WhatsApp e guardados pelo servidor. Se o arquivo
 * não existir (ainda baixando, ou a tentativa falhou), mostra um aviso claro
 * com "Tentar de novo" no lugar da mídia.
 */
/** Quantas vezes a tela tenta de novo sozinha antes de mostrar "não consegui carregar", e com que intervalo. */
const REPETICOES_AUTOMATICAS = 2
const ESPERA_ENTRE_REPETICOES_MS = 8_000

/** Mostra a mídia conforme o tipo e tenta de novo quando ela falha. */
const Anexo = React.memo(function Anexo({ mensagem }: { mensagem: Mensagem }) {
  const [falhou, setFalhou] = useState(false)
  // repetições automáticas: o arquivo pode estar baixando no servidor agora mesmo
  const [repeticao, setRepeticao] = useState(0)
  // muda a cada "tentar de novo" (e força o servidor a tentar, mesmo que tenha falhado há pouco)
  const [tentativa, setTentativa] = useState(0)
  const aoFalhar = useCallback(() => setFalhou(true), [])
  const anexo = mensagem.anexo
  const base = api.urlMidiaMensagem(mensagem.conversaId, mensagem.id)
  // URL nova a cada repetição obriga o navegador a pedir de novo, em vez de reaproveitar o erro
  const url = tentativa ? `${base}?forcar=1&tentativa=${tentativa}` : repeticao ? `${base}?repeticao=${repeticao}` : base
  const repetindo = falhou && !tentativa && repeticao < REPETICOES_AUTOMATICAS

  useEffect(() => {
    if (!repetindo) return
    const timer = setTimeout(() => {
      setRepeticao((r) => r + 1)
      setFalhou(false)
    }, ESPERA_ENTRE_REPETICOES_MS)
    return () => clearTimeout(timer)
  }, [repetindo])

  // documento é um link: o navegador não avisa sozinho quando o arquivo não
  // existe — a pessoa clicava e caía numa página vazia. Confere antes.
  useEffect(() => {
    if (anexo?.tipo !== 'documento') return
    let vivo = true
    fetch(url, { method: 'HEAD' })
      .then((r) => {
        if (vivo && !r.ok) setFalhou(true)
      })
      .catch(() => {
        if (vivo) setFalhou(true)
      })
    return () => {
      vivo = false
    }
  }, [anexo?.tipo, url])

  if (!anexo) return null

  // cartão de contato
  if (anexo.tipo === 'contato') {
    const contatos = anexo.contatos || []
    if (!contatos.length) return <>{mensagem.texto}</>
    return (
      <div className="pilha" style={{ gap: 8 }}>
        {contatos.map((c, i) => (
          <div key={i} className="cartao-contato">
            <IconePessoa tamanho={18} />
            <div className="crescer">
              <strong>{c.nome || 'Contato'}</strong>
              {c.telefones.map((t) => (
                <div key={t} className="mono" style={{ fontSize: 12.5 }}>
                  {t}
                </div>
              ))}
            </div>
            {c.telefones[0] && (
              <button
                type="button"
                className="btn-icone"
                title="Copiar número"
                onClick={() => navigator.clipboard?.writeText(c.telefones[0])}
              >
                <IconeCopiar tamanho={14} />
              </button>
            )}
          </div>
        ))}
      </div>
    )
  }

  if (anexo.tipo === 'localizacao') return <>{mensagem.texto}</>

  if (repetindo) {
    return (
      <div className="anexo-indisponivel">
        {NOME_DO_TIPO[anexo.tipo] || 'Arquivo'}: buscando o arquivo no WhatsApp…
      </div>
    )
  }

  if (falhou) {
    return (
      <AnexoIndisponivel
        mensagem={mensagem}
        aoTentarDeNovo={() => {
          setFalhou(false)
          setTentativa((t) => t + 1)
        }}
      />
    )
  }

  // imagem
  if (anexo.tipo === 'imagem') {
    const legenda = legendaVisivel(mensagem.texto, 'imagem')
    return (
      <>
        <a href={url} target="_blank" rel="noreferrer" title="Abrir a imagem em tamanho real">
          <img
            src={url}
            alt=""
            onError={aoFalhar}
            style={{ display: 'block', maxWidth: '100%', maxHeight: 320, borderRadius: 10, marginBottom: legenda ? 6 : 0 }}
          />
        </a>
        {legenda}
      </>
    )
  }

  // vídeo
  if (anexo.tipo === 'video') {
    const legenda = legendaVisivel(mensagem.texto, 'vídeo')
    return (
      <>
        <video
          controls
          preload="metadata"
          src={url}
          onError={aoFalhar}
          style={{ display: 'block', maxWidth: '100%', maxHeight: 320, borderRadius: 10, marginBottom: legenda ? 6 : 0 }}
        />
        {legenda}
      </>
    )
  }

  if (anexo.tipo === 'figurinha') {
    return <img src={url} alt="" onError={aoFalhar} style={{ display: 'block', width: 128, height: 128 }} />
  }

  if (anexo.tipo === 'audio') {
    return <PlayerDeAudio url={url} onError={aoFalhar} />
  }

  // documento para abrir ou baixar
  if (anexo.tipo === 'documento') {
    return (
      <a href={url} target="_blank" rel="noreferrer" download={anexo.nomeArquivo} className="fila" style={{ gap: 8 }}>
        <IconeDocumento tamanho={22} />
        <span className="crescer recortar" style={{ textDecoration: 'underline' }}>
          {anexo.nomeArquivo || 'arquivo'}
        </span>
      </a>
    )
  }

  return <>{mensagem.texto}</>
})

/** Velocidades de reprodução do áudio. */
const VELOCIDADES_AUDIO = [1, 1.5, 2] as const

/**
 * O áudio de uma mensagem, com velocidade ajustável (1x / 1,5x / 2x).
 * Memoizado e dono do próprio `<audio>`: como a `url` de uma mensagem nunca
 * muda, este componente nunca re-renderiza depois do primeiro desenho — nada
 * que aconteça em outra conversa (ou nesta, status de outra mensagem) chega
 * a tocar neste elemento, então ele nunca é cortado nem perde o lugar.
 */
const PlayerDeAudio = React.memo(function PlayerDeAudio({
  url,
  onError,
}: {
  url: string
  onError: () => void
}) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [velocidade, setVelocidade] = useState<number>(1)

  function aplicarVelocidade(v: number) {
    setVelocidade(v)
    if (audioRef.current) audioRef.current.playbackRate = v
  }

  return (
    <div className="audio-mensagem">
      <audio
        ref={audioRef}
        controls
        preload="metadata"
        src={url}
        onError={onError}
        // o navegador reseta a velocidade quando o áudio termina de carregar
        onLoadedMetadata={(e) => {
          e.currentTarget.playbackRate = velocidade
        }}
        style={{ display: 'block', width: 240 }}
      />
      <div className="opcoes compacta" style={{ marginTop: 6, alignSelf: 'flex-start' }}>
        {VELOCIDADES_AUDIO.map((v) => (
          <button
            key={v}
            type="button"
            className={velocidade === v ? 'ativo' : ''}
            onClick={() => aplicarVelocidade(v)}
            title={`Ouvir em ${v}x`}
          >
            {v.toFixed(1)}x
          </button>
        ))}
      </div>
    </div>
  )
})

export default Anexo
