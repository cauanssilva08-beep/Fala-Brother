/** Gravação de áudio pelo microfone, para enviar na conversa. */
import { useEffect, useRef, useState } from 'react'
import { useLoja } from '../api/estado'
import { IconeEnviar, IconeFechar } from '../componentes/Icones'

/** Converte o áudio gravado em texto base64 para enviar ao servidor. */
export function blobParaBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader()
    leitor.onloadend = () => {
      const resultado = String(leitor.result || '')
      // "data:audio/webm;base64,AAAA…" — só a parte depois da vírgula interessa
      resolve(resultado.slice(resultado.indexOf(',') + 1))
    }
    leitor.onerror = () => reject(leitor.error)
    leitor.readAsDataURL(blob)
  })
}

/** Segundos no formato 1:05. */
function formatarTempo(segundos: number) {
  const m = Math.floor(segundos / 60)
  const s = segundos % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

/**
 * Grava um áudio pelo microfone do navegador enquanto está montado — pede
 * permissão assim que aparece, e para sozinho se o componente sumir (ex.:
 * trocou de conversa no meio da gravação), sem mandar nada nesse caso.
 */
export default function GravadorDeAudio({
  podeGravar,
  onCancelar,
  onEnviar,
}: {
  podeGravar: boolean
  onCancelar: () => void
  onEnviar: (blob: Blob, mimetype: string) => void
}) {
  const loja = useLoja()
  const [segundos, setSegundos] = useState(0)
  const gravadorRef = useRef<MediaRecorder | null>(null)
  const pedacosRef = useRef<Blob[]>([])
  const enviarAoPararRef = useRef(false)

  useEffect(() => {
    if (!podeGravar) {
      loja.avisar('Esta conversa não está ligada a um número conectado — não dá para enviar áudio.', 'erro')
      onCancelar()
      return
    }
    let cancelado = false
    let timer: number | undefined

    navigator.mediaDevices
      ?.getUserMedia({ audio: true })
      .then((stream) => {
        if (cancelado) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        const gravador = new MediaRecorder(stream)
        pedacosRef.current = []
        gravador.ondataavailable = (e) => {
          if (e.data.size > 0) pedacosRef.current.push(e.data)
        }
        gravador.onstop = () => {
          stream.getTracks().forEach((t) => t.stop())
          if (enviarAoPararRef.current && pedacosRef.current.length) {
            onEnviar(new Blob(pedacosRef.current, { type: gravador.mimeType }), gravador.mimeType)
          }
        }
        gravador.start()
        gravadorRef.current = gravador
        timer = window.setInterval(() => setSegundos((s) => s + 1), 1000)
      })
      .catch(() => {
        loja.avisar('Não consegui acessar o microfone — confira a permissão do navegador.', 'erro')
        onCancelar()
      })

    return () => {
      cancelado = true
      if (timer) window.clearInterval(timer)
      // some o componente (trocou de conversa, por ex.) sem ter clicado enviar: descarta
      enviarAoPararRef.current = false
      if (gravadorRef.current && gravadorRef.current.state !== 'inactive') gravadorRef.current.stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function parar(enviar: boolean) {
    enviarAoPararRef.current = enviar
    if (gravadorRef.current && gravadorRef.current.state !== 'inactive') gravadorRef.current.stop()
  }

  return (
    <div className="linha gravando-audio">
      <span className="ponto-gravando" />
      <span className="crescer" style={{ fontSize: 13, color: 'var(--txt-2)' }}>
        Gravando… {formatarTempo(segundos)}
      </span>
      <button className="btn-icone" onClick={() => parar(false)} title="Cancelar">
        <IconeFechar tamanho={16} />
      </button>
      <button className="enviar" onClick={() => parar(true)} title="Enviar áudio">
        <IconeEnviar tamanho={18} />
      </button>
    </div>
  )
}
