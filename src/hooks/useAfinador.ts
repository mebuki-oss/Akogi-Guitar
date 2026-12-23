import { useCallback, useEffect, useRef, useState } from 'react'
import { BANDA, crearDetector } from '../audio/detector'
import { cuerdaMasCercana } from '../datos/afinacion'
import type { Textos } from '../i18n'

export type Lectura = { indice: number; cents: number; frecuencia: number }
export type ErrorMicro = keyof Textos['afinador']['errores']
export type EstadoMicro = 'apagado' | 'pidiendo' | 'escuchando'

const INTERVALO = 50
/** Un micrófono que funciona nunca da ceros exactos: tras este tiempo así, algo lo bloquea. */
const ESPERA_MUDO = 1500
/** Sin procesar se oye mejor la guitarra; si así llega mudo, se prueba con lo que dé el dispositivo. */
const SIN_PROCESAR = { echoCancellation: false, noiseSuppression: false, autoGainControl: false }

/** Nivel de entrada, de 0 a 4 barras. */
const barras = (pico: number) => Math.max(0, Math.min(4, Math.round((20 * Math.log10(pico || 1e-6) + 58) / 11)))

const tipoError = (error: unknown): ErrorMicro => {
  const nombre = error instanceof DOMException ? error.name : ''
  if (nombre === 'NotAllowedError') return 'bloqueado'
  if (nombre === 'NotFoundError') return 'ausente'
  return 'ocupado'
}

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
    // Se crea aquí, dentro del toque del usuario: tras esperar el permiso podría nacer suspendido.
    const contexto = new AudioContext()
    const alVolver = () => document.visibilityState === 'visible' && void contexto.resume()
    const abrir = async (audio: MediaTrackConstraints | true) => {
      const nuevo = await navigator.mediaDevices.getUserMedia({ audio })
      if (propia !== sesion.current) {
        nuevo.getTracks().forEach((p) => p.stop())
        return false
      }
      flujo?.getTracks().forEach((p) => { p.onended = null; p.stop() })
      flujo = nuevo
      flujo.getTracks()[0].onended = () => {
        apagar()
        setError('desconectado')
      }
      return true
    }
    try {
      if (!(await abrir(SIN_PROCESAR))) return void contexto.close()
      await contexto.resume()
      if (propia !== sesion.current) {
        flujo!.getTracks().forEach((p) => p.stop())
        return void contexto.close()
      }

      const filtro = (type: BiquadFilterType, frequency: number) => new BiquadFilterNode(contexto, { type, frequency, Q: -3 })
      const entrada = filtro('highpass', BANDA.grave)
      const detector = crearDetector(contexto.sampleRate)
      const analizador = new AnalyserNode(contexto, { fftSize: detector.muestras })
      entrada.connect(filtro('highpass', BANDA.grave)).connect(filtro('lowpass', BANDA.aguda)).connect(analizador)
      const crudo = new AnalyserNode(contexto, { fftSize: 2048 }) // sin filtrar, para el nivel
      let fuente = contexto.createMediaStreamSource(flujo!)
      const conectar = () => { fuente.connect(entrada); fuente.connect(crudo) }
      conectar()

      const muestras = new Float32Array(detector.muestras)
      const sinFiltrar = new Float32Array(crudo.fftSize)
      let conSonido = performance.now()
      let reintentado = false
      let avisado = false

      const reloj = setInterval(() => {
        const ahora = performance.now()
        if (contexto.state !== 'running') {
          conSonido = ahora
          if (document.visibilityState === 'visible') void contexto.resume()
          return
        }
        crudo.getFloatTimeDomainData(sinFiltrar)
        const pico = sinFiltrar.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
        setNivel(barras(pico))
        if (pico > 0) {
          conSonido = ahora
          if (avisado) setError(null)
          avisado = false
        } else if (ahora - conSonido > ESPERA_MUDO && !avisado) {
          if (reintentado) {
            avisado = true
            setError('mudo')
          } else {
            reintentado = true
            conSonido = ahora
            abrir(true).then((abierto) => {
              if (!abierto) return
              fuente.disconnect()
              fuente = contexto.createMediaStreamSource(flujo!)
              conectar()
            }, () => {}) // si no se puede, sigue el primero y saldrá el aviso
          }
        }

        analizador.getFloatTimeDomainData(muestras)
        const frecuencia = detector.leer(muestras, ahora)
        setLectura(frecuencia === null ? null : { ...cuerdaMasCercana(frecuencia), frecuencia })
      }, INTERVALO)

      document.addEventListener('visibilitychange', alVolver)
      limpiar.current = () => {
        clearInterval(reloj)
        document.removeEventListener('visibilitychange', alVolver)
        flujo?.getTracks().forEach((p) => { p.onended = null; p.stop() })
        void contexto.close()
      }
      setEstado('escuchando')
    } catch (e) {
      flujo?.getTracks().forEach((p) => p.stop())
      if (contexto.state !== 'closed') void contexto.close()
      if (propia !== sesion.current) return
      setEstado('apagado')
      setError(tipoError(e))
    }
  }, [apagar])

  useEffect(() => apagar, [apagar])

  return { estado, lectura, nivel, error, encender, apagar }
}
