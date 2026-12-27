import { useCallback, useEffect, useRef, useState } from 'react'
import { BANDA, crearDetector } from '../audio/detector'
import { abrirMicrofono, barras, tipoError, type ErrorMicro, type EstadoMicro } from '../audio/microfono'
import { cuerdaMasCercana } from '../datos/afinacion'
import { anotarFallo, anotarSuceso } from '../lib/diagnostics'

export type { EstadoMicro }
export type Lectura = { indice: number; cents: number; frecuencia: number }

const INTERVALO = 50

export function useAfinador() {
  const [estado, setEstado] = useState<EstadoMicro>('apagado')
  const [lectura, setLectura] = useState<Lectura | null>(null)
  const [nivel, setNivel] = useState(0)
  const [error, setError] = useState<ErrorMicro | null>(null)
  const limpiar = useRef<(() => void) | null>(null)
  const sesion = useRef(0)

  const apagar = useCallback(() => {
    sesion.current++
    limpiar.current?.()
    limpiar.current = null
    setEstado('apagado')
    setLectura(null)
    setNivel(0)
    setError(null)
  }, [])

  const encender = useCallback(async () => {
    const propia = ++sesion.current
    setError(null)
    setEstado('pidiendo')
    try {
      const micro = await abrirMicrofono({
        sigue: () => propia === sesion.current,
        alDesconectar: () => {
          apagar()
          setError('desconectado')
        },
        alMudo: (mudo) => setError(mudo ? 'mudo' : null),
      })
      if (!micro) return

      const { contexto } = micro
      const filtro = (type: BiquadFilterType, frequency: number) => new BiquadFilterNode(contexto, { type, frequency, Q: -3 })
      const detector = crearDetector(contexto.sampleRate)
      const analizador = new AnalyserNode(contexto, { fftSize: detector.muestras })
      micro.salida.connect(filtro('highpass', BANDA.grave)).connect(filtro('highpass', BANDA.grave)).connect(filtro('lowpass', BANDA.aguda)).connect(analizador)
      const muestras = new Float32Array(detector.muestras)

      const reloj = setInterval(() => {
        const ahora = performance.now()
        const pico = micro.revisar(ahora)
        if (pico === null) {
          setLectura(null)
          setNivel(0)
          return
        }
        setNivel(barras(pico))
        analizador.getFloatTimeDomainData(muestras)
        const frecuencia = detector.leer(muestras, ahora)
        setLectura(frecuencia === null ? null : { ...cuerdaMasCercana(frecuencia), frecuencia })
      }, INTERVALO)

      limpiar.current = () => {
        clearInterval(reloj)
        micro.cerrar()
      }
      setEstado('escuchando')
      anotarSuceso('tuner_start')
    } catch (e) {
      if (propia !== sesion.current) return
      anotarFallo(e, 'microphone')
      setEstado('apagado')
      setError(tipoError(e))
    }
  }, [apagar])

  useEffect(() => apagar, [apagar])

  // En segundo plano Android calla el micrófono, y parecería averiado: se suelta y se vuelve a abrir al regresar.
  useEffect(() => {
    let retomar = false
    const alCambiar = () => {
      if (document.hidden) {
        retomar = limpiar.current !== null
        if (retomar) apagar()
      } else if (retomar) {
        retomar = false
        void encender()
      }
    }
    document.addEventListener('visibilitychange', alCambiar)
    return () => document.removeEventListener('visibilitychange', alCambiar)
  }, [apagar, encender])

  return { estado, lectura, nivel, error, encender, apagar }
}
