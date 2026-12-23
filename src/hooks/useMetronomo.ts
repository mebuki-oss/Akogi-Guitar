import { useCallback, useEffect, useRef, useState } from 'react'
import * as Tone from 'tone'
import { sonarClic } from '../audio/clics'
import { iniciarAudio } from '../audio/motor'
import { vibrar } from '../lib/vibracion'
import { BPM_MAX, BPM_MIN, COMPASES, type Compas } from '../datos/compases'

const limitar = (v: number) => Math.round(Math.min(BPM_MAX, Math.max(BPM_MIN, v)))

export function useMetronomo() {
  const [bpm, setBpm] = useState(96)
  const [compas, setCompas] = useState<Compas>(COMPASES[2])
  const [activo, setActivo] = useState(false)
  const [pulso, setPulso] = useState<number | null>(null)
  const encendido = useRef(false)
  const siguiente = useRef(0)
  const compasActual = useRef(compas)
  const toques = useRef<number[]>([])

  useEffect(() => {
    Tone.getTransport().bpm.value = bpm
  }, [bpm])

  const detener = useCallback(() => {
    encendido.current = false
    Tone.getTransport().stop().cancel()
    Tone.getDraw().cancel()
    setActivo(false)
    setPulso(null)
  }, [])

  const alternar = useCallback(async () => {
    if (encendido.current) return detener()
    encendido.current = true
    setActivo(true)
    await iniciarAudio()
    if (!encendido.current) return // se detuvo mientras arrancaba el audio
    const transporte = Tone.getTransport()
    transporte.stop().cancel()
    siguiente.current = 0
    transporte.scheduleRepeat((momento) => {
      const { acentos } = compasActual.current
      const indice = siguiente.current % acentos.length
      siguiente.current = indice + 1
      sonarClic(acentos[indice], momento)
      Tone.getDraw().schedule(() => {
        setPulso(indice)
        vibrar(acentos[indice])
      }, momento)
    }, '4n')
    transporte.start('+0.05')
  }, [detener])

  useEffect(() => detener, [detener])

  const cambiarBpm = useCallback((v: number | ((previo: number) => number)) => {
    setBpm((previo) => limitar(typeof v === 'function' ? v(previo) : v))
  }, [])

  const cambiarCompas = useCallback((nuevo: Compas) => {
    compasActual.current = nuevo
    siguiente.current = 0
    setCompas(nuevo)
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

  return { bpm, compas, activo, pulso, alternar, cambiarBpm, cambiarCompas, marcarToque }
}
