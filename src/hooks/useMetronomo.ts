import { useCallback, useRef, useState } from 'react'
import { BPM_MAX, BPM_MIN, COMPASES, type Compas } from '../datos/compases'
import { usePulso } from './usePulso'

const limitar = (v: number) => Math.round(Math.min(BPM_MAX, Math.max(BPM_MIN, v)))

export function useMetronomo() {
  const [bpm, setBpm] = useState(96)
  const [compas, setCompas] = useState<Compas>(COMPASES[2])
  const { activo, pulso, alternar } = usePulso({ bpm, acentos: compas.acentos })
  const toques = useRef<number[]>([])

  const cambiarBpm = useCallback((v: number | ((previo: number) => number)) => {
    setBpm((previo) => limitar(typeof v === 'function' ? v(previo) : v))
  }, [])

  const marcarToque = useCallback(() => {
    const ahora = performance.now()
    const previos = toques.current
    if (previos.length && ahora - previos[previos.length - 1] > 2200) previos.length = 0
    previos.push(ahora)
    if (previos.length > 6) previos.shift()
    if (previos.length > 1)
      cambiarBpm((60000 * (previos.length - 1)) / (ahora - previos[0]))
  }, [cambiarBpm])

  return { bpm, compas, activo, pulso, alternar, cambiarBpm, cambiarCompas: setCompas, marcarToque }
}
