import { useCallback, useEffect, useRef, useState } from 'react'
import { cargarSonido, sonido } from '../audio/carga'
import type { Acento } from '../datos/compases'
import { anotarFallo, anotarSuceso } from '../lib/diagnostics'
import { vibrar } from '../lib/vibracion'

/** El pulso de un metrónomo. Si cambian el tempo o el compás mientras suena, se adapta. */
export function usePulso({ bpm, acentos, entrada = 0 }: {
  bpm: number
  acentos: Acento[]
  /** Pulsos que suenan antes de empezar a contar. */
  entrada?: number
}) {
  const [activo, setActivo] = useState(false)
  /** Desde el primer pulso; negativo durante la entrada y null en silencio. */
  const [paso, setPaso] = useState<number | null>(null)
  const [fallo, setFallo] = useState(false)
  const encendido = useRef(false)
  const siguiente = useRef(0)
  const compasActual = useRef(acentos)
  const bpmActual = useRef(bpm)

  useEffect(() => {
    bpmActual.current = bpm
    sonido()?.fijarBpm(bpm)
  }, [bpm])
  useEffect(() => {
    compasActual.current = acentos
    siguiente.current = 0
  }, [acentos])

  const detener = useCallback(() => {
    encendido.current = false
    sonido()?.pararPulso()
    setActivo(false)
    setPaso(null)
  }, [])

  const alternar = useCallback(async () => {
    if (encendido.current) return detener()
    encendido.current = true
    setActivo(true)
    setFallo(false)
    anotarSuceso('metronome_start')
    try {
      const { iniciarAudio, iniciarPulso, fijarBpm, sonarClic } = await cargarSonido()
      await iniciarAudio()
      if (!encendido.current) return // se detuvo mientras arrancaba el audio
      fijarBpm(bpmActual.current)
      siguiente.current = -entrada
      iniciarPulso((momento) => {
        const este = siguiente.current++
        const n = compasActual.current.length
        const acento = compasActual.current[((este % n) + n) % n]
        sonarClic(acento, momento)
        return () => {
          setPaso(este)
          vibrar(acento)
        }
      })
    } catch (e) {
      anotarFallo(e, 'sound')
      detener()
      setFallo(true)
    }
  }, [detener, entrada])

  useEffect(() => detener, [detener])

  const n = acentos.length
  return { activo, paso, pulso: paso === null ? null : ((paso % n) + n) % n, fallo, alternar }
}
