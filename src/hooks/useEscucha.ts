import { useCallback, useEffect, useRef, useState } from 'react'
import { crearOido, TRAMO, type Veredicto } from '../audio/escucha'
import { abrirMicrofono, tipoError, type ErrorMicro, type EstadoMicro } from '../audio/microfono'
import { ajustesLocales } from '../lib/ajustesLocales'

const INTERVALO = 100
/** Al empezar un compás, el análisis aún contiene el acorde anterior y el golpe de la púa. */
const ESPERA = 520

/** El acorde que toca ahora. `n` es el compás, desde 0. */
export interface Turno {
  n: number
  esperado: string
  otro: string
}

/** Escucha la guitarra durante un ejercicio y anota, compás a compás, si sonó el acorde que tocaba. */
export function useEscucha(turno: Turno | null) {
  const [estado, setEstado] = useState<EstadoMicro>('apagado')
  const [error, setError] = useState<ErrorMicro | null>(null)
  const [compases, setCompases] = useState<Veredicto[]>([])
  const oido = useRef<ReturnType<typeof crearOido> | null>(null)
  const desde = useRef(Infinity) // a partir de cuándo lo que se oye es de este compás
  const limpiar = useRef<(() => void) | null>(null)
  const sesion = useRef(0)

  const apagar = useCallback(() => {
    sesion.current++
    limpiar.current?.()
    limpiar.current = null
    oido.current = null
    setEstado('apagado')
  }, [])

  /** Hay que llamarlo dentro del toque del usuario. */
  const encender = useCallback(async (): Promise<'lista' | 'fallo' | 'cancelada'> => {
    const propia = ++sesion.current
    const sigue = () => propia === sesion.current
    setError(null)
    setCompases([])
    setEstado('pidiendo')
    try {
      const micro = await abrirMicrofono({
        sigue,
        alDesconectar: () => {
          apagar()
          setError('desconectado')
        },
        alMudo: (mudo) => setError(mudo ? 'mudo' : null),
      })
      if (!micro) return 'cancelada'

      const analizador = new AnalyserNode(micro.contexto, { fftSize: TRAMO, smoothingTimeConstant: 0 })
      micro.salida.connect(analizador)
      const espectro = new Float32Array(analizador.frequencyBinCount)
      const nuevo = crearOido(micro.contexto.sampleRate, ajustesLocales().a4)
      const reloj = setInterval(() => {
        const ahora = performance.now()
        if (!micro.revisar(ahora) || ahora < desde.current) return
        analizador.getFloatFrequencyData(espectro)
        nuevo.oir(espectro)
      }, INTERVALO)

      oido.current = nuevo
      limpiar.current = () => {
        clearInterval(reloj)
        micro.cerrar()
      }
      setEstado('escuchando')
      return 'lista'
    } catch (e) {
      if (!sigue()) return 'cancelada'
      setEstado('apagado')
      setError(tipoError(e))
      return 'fallo'
    }
  }, [apagar])

  const { n, esperado, otro } = turno ?? {}
  useEffect(() => {
    if (n === undefined) return
    oido.current?.vaciar()
    desde.current = performance.now() + ESPERA
    return () => {
      desde.current = Infinity
      const veredicto = oido.current?.juzgar(esperado!, otro!)
      if (veredicto) setCompases((lista) => Object.assign([...lista], { [n]: veredicto }))
    }
  }, [n, esperado, otro])

  useEffect(() => apagar, [apagar])

  return { estado, error, compases, encender, apagar }
}
