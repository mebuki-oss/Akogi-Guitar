/** Abre el micrófono para analizar lo que suena. Lo usan el afinador y el entrenador; el sonido no se graba ni se envía. */
import type { Textos } from '../i18n'

export type ErrorMicro = keyof Textos['afinador']['errores']
export type EstadoMicro = 'apagado' | 'pidiendo' | 'escuchando'

/** Un micrófono que funciona nunca da ceros exactos: tras este tiempo así, algo lo bloquea. */
const ESPERA_MUDO = 1500
/** Sin procesar se oye mejor la guitarra; si así llega mudo, se prueba con lo que dé el dispositivo. */
const SIN_PROCESAR = { echoCancellation: false, noiseSuppression: false, autoGainControl: false }

export const tipoError = (error: unknown): ErrorMicro => {
  const nombre = error instanceof DOMException ? error.name : ''
  if (nombre === 'NotAllowedError') return 'bloqueado'
  if (nombre === 'NotFoundError') return 'ausente'
  if (nombre === 'SecurityError') return 'inseguro'
  return 'ocupado'
}

/** Nivel de entrada, de 0 a 4 barras, a partir del pico de volumen. */
export const barras = (pico: number) => Math.max(0, Math.min(4, Math.round((20 * Math.log10(pico || 1e-6) + 58) / 11)))

interface Opciones {
  /** Falso cuando ya no hace falta: se cierra sin llegar a usarse. */
  sigue: () => boolean
  alDesconectar: () => void
  /** Está abierto pero no llega ningún sonido; con `false`, ya vuelve a llegar. */
  alMudo: (mudo: boolean) => void
}

/** Hay que llamarlo dentro del toque del usuario. Lanza un error si no se pudo, y da null si dejó de hacer falta. */
export async function abrirMicrofono({ sigue, alDesconectar, alMudo }: Opciones) {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('Hace falta HTTPS', 'SecurityError')
  let flujo: MediaStream | undefined
  // Se crea aquí, dentro del toque del usuario: tras esperar el permiso podría nacer suspendido.
  const contexto = new AudioContext()
  const soltar = () => flujo?.getTracks().forEach((p) => { p.onended = null; p.stop() })
  const cerrar = () => {
    soltar()
    if (contexto.state !== 'closed') void contexto.close()
  }
  const abrir = async (audio: MediaTrackConstraints | true) => {
    const nuevo = await navigator.mediaDevices.getUserMedia({ audio })
    if (!sigue()) {
      nuevo.getTracks().forEach((p) => p.stop())
      return false
    }
    soltar()
    flujo = nuevo
    flujo.getTracks()[0].onended = alDesconectar
    return true
  }

  try {
    if (await abrir(SIN_PROCESAR)) await contexto.resume()
    if (!sigue()) {
      cerrar()
      return null
    }
    const salida = new AnalyserNode(contexto, { fftSize: 2048 }) // sin filtrar: mide el nivel y deja pasar el sonido
    let fuente = contexto.createMediaStreamSource(flujo!)
    fuente.connect(salida)

    const muestras = new Float32Array(salida.fftSize)
    let conSonido = performance.now()
    let reintentado = false
    let avisado = false

    return {
      contexto,
      /** De aquí sale el sonido, aunque por dentro se cambie de micrófono. */
      salida: salida as AudioNode,
      cerrar,
      /** Hay que llamarlo cada poco. Da el pico de volumen, de 0 a 1, o null si el audio está en pausa. */
      revisar(ahora: number) {
        if (contexto.state !== 'running') {
          conSonido = ahora
          if (document.visibilityState === 'visible') void contexto.resume()
          return null
        }
        salida.getFloatTimeDomainData(muestras)
        const pico = muestras.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
        if (pico > 0) {
          conSonido = ahora
          if (avisado) alMudo(false)
          avisado = false
        } else if (ahora - conSonido > ESPERA_MUDO && !avisado) {
          if (reintentado) {
            avisado = true
            alMudo(true)
          } else {
            reintentado = true
            conSonido = ahora
            abrir(true).then((abierto) => {
              if (!abierto) return
              fuente.disconnect()
              fuente = contexto.createMediaStreamSource(flujo!)
              fuente.connect(salida)
            }, () => {}) // si no se puede, sigue el primero y saldrá el aviso
          }
        }
        return pico
      },
    }
  } catch (error) {
    cerrar()
    throw error
  }
}
export type Microfono = NonNullable<Awaited<ReturnType<typeof abrirMicrofono>>>
