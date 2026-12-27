import { CUERDAS, estaAfinada } from '../datos/afinacion'

/** Lecturas iguales y seguidas, una cada 50 ms, para dar por buena o por mala una cuerda. */
export const SEGUIDAS = 8

/** Sigue qué cuerdas quedan afinadas. Devuelve true solo en la lectura que completa las seis. */
export function crearRevision() {
  const afinadas = new Set<number>()
  let anterior = ''
  let veces = 0
  return (cuerda: number, cents: number) => {
    const bien = estaAfinada(cents)
    const esta = `${cuerda} ${bien}`
    veces = esta === anterior ? veces + 1 : 1
    anterior = esta
    if (veces !== SEGUIDAS) return false
    const antes = afinadas.size
    if (bien) afinadas.add(cuerda)
    else afinadas.delete(cuerda)
    return afinadas.size > antes && afinadas.size === CUERDAS.length
  }
}
