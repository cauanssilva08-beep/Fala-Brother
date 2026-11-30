/** A cor do pontinho de estado, usada na lista e na ficha. */
import type { EstadoConversa } from '../api/tipos'

/** Amarelo: na fila · destaque: com a IA · azul: com a equipe · verde: resolvida. */
export function corDoEstado(estado: EstadoConversa) {
  if (estado === 'aguardando') return 'var(--amarelo)'
  if (estado === 'ia') return 'var(--acento)'
  if (estado === 'humano') return 'var(--azul)'
  return 'var(--verde)'
}
