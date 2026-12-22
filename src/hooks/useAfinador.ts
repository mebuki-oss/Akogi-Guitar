import { PitchDetector } from 'pitchy'
import { useCallback, useEffect, useRef, useState } from 'react'
import { cuerdaMasCercana } from '../datos/afinacion'
import type { Textos } from '../i18n'

export type Lectura = { indice: number; cents: number; frecuencia: number }
export type ErrorMicro = keyof Textos['afinador']['errores']
export type EstadoMicro = 'apagado' | 'pidiendo' | 'escuchando'

const INTERVALO = 50
const ESPERA_SILENCIO = 1500

const tipoError = (error: unknown): ErrorMicro => {
  const nombre = error instanceof DOMException ? error.name : ''
  if (nombre === 'NotAllowedError') return 'bloqueado'
  if (nombre === 'NotFoundError') return 'ausente'
  return 'ocupado'
}

export function useAfinador() {
  const [estado, setEstado] = useState<EstadoMicro>('apagado')
  const [lectura, setLectura] = useState<Lectura | null>(null)
  const [error, setError] = useState<ErrorMicro | null>(null)
  const limpiar = useRef<(() => void) | null>(null)
  const sesion = useRef(0)

  const apagar = useCallback(() => {
    sesion.current++
    limpiar.current?.()
    limpiar.current = null
    setEstado('apagado')
    setLectura(null)
  }, [])

  const encender = useCallback(async () => {
    const propia = ++sesion.current
    setError(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('inseguro')
      return
    }
    setEstado('pidiendo')
    let flujo: MediaStream | undefined
    try {
      flujo = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      })
      if (propia !== sesion.current) return flujo.getTracks().forEach((p) => p.stop())

      const contexto = new AudioContext()
      const analizador = contexto.createAnalyser()
      analizador.fftSize = 4096
      contexto.createMediaStreamSource(flujo).connect(analizador)
      const detector = PitchDetector.forFloat32Array(analizador.fftSize)
      detector.minVolumeDecibels = -50
      const muestras = new Float32Array(analizador.fftSize)
      const recientes: number[] = []
      let ultima = 0

      const reloj = setInterval(() => {
        analizador.getFloatTimeDomainData(muestras)
        const [frecuencia, claridad] = detector.findPitch(muestras, contexto.sampleRate)
        const ahora = performance.now()
        if (claridad > 0.93 && frecuencia > 55 && frecuencia < 700) {
          if (recientes.length && Math.abs(Math.log2(frecuencia / recientes[recientes.length - 1])) > 0.05)
            recientes.length = 0 // nota nueva
          recientes.push(frecuencia)
          if (recientes.length > 5) recientes.shift()
          const mediana = [...recientes].sort((a, b) => a - b)[recientes.length >> 1]
          ultima = ahora
          setLectura({ ...cuerdaMasCercana(mediana), frecuencia: mediana })
        } else if (ahora - ultima > ESPERA_SILENCIO) {
          recientes.length = 0
          setLectura(null)
        }
      }, INTERVALO)

      const pistas = flujo.getTracks()
      limpiar.current = () => {
        clearInterval(reloj)
        pistas.forEach((p) => p.stop())
        void contexto.close()
      }
      pistas[0].onended = () => {
        apagar()
        setError('desconectado')
      }
      setEstado('escuchando')
    } catch (e) {
      flujo?.getTracks().forEach((p) => p.stop())
      if (propia !== sesion.current) return
      setEstado('apagado')
      setError(tipoError(e))
    }
  }, [apagar])

  useEffect(() => apagar, [apagar])

  return { estado, lectura, error, encender, apagar }
}
