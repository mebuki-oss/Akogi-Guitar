import { useCallback, useEffect, useRef, useState } from 'react'
import { crearOido, TRAMO, type Veredicto } from '../audio/escucha'
import { abrirMicrofono, tipoError, type ErrorMicro, type EstadoMicro } from '../audio/microfono'
import { ajustesLocales } from '../lib/ajustesLocales'
import { anotarFallo } from '../lib/diagnostics'

const INTERVALO = 100
/** Al empezar un compás, el análisis aún contiene el acorde anterior y el golpe de la púa. */
const ESPERA = 520

/** El acorde que toca ahora. `n` es el compás, desde 0. */
export interface Turno {
  n: number
  esperado: string
  /** El anterior: el que sigue sonando si no se cambió. */
  otro: string
}

/**
 * Escucha la guitarra durante un ejercicio y anota, compás a compás, si sonó el acorde que tocaba.
 * Mientras tanto da el `nivel` de la guitarra, de 0 a 4, y si ya `suena` el acorde de este compás.
 */
export function useEscucha(turno: Turno | null) {
  const [estado, setEstado] = useState<EstadoMicro>('apagado')
  const [error, setError] = useState<ErrorMicro | null>(null)
  const [compases, setCompases] = useState<Veredicto[]>([])
  const [nivel, setNivel] = useState(0)
  const [logrado, setLogrado] = useState<number | null>(null) // el compás en el que ya se oye su acorde
  const actual = useRef<Turno | null>(null)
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
    setNivel(0)
  }, [])

  /** Hay que llamarlo dentro del toque del usuario. */
  const encender = useCallback(async (): Promise<'lista' | 'fallo' | 'cancelada'> => {
    const propia = ++sesion.current
    const sigue = () => propia === sesion.current
    setError(null)
    setCompases([])
    setLogrado(null)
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
        if (!micro.revisar(ahora)) return setNivel(0)
        analizador.getFloatFrequencyData(espectro)
        const cuenta = ahora >= desde.current
        const oida = nuevo.oir(espectro, cuenta)
        setNivel((antes) => Math.max(oida, antes - 1)) // baja poco a poco: el clic puede tapar la guitarra un instante
        const turno = actual.current
        if (cuenta && turno) setLogrado(nuevo.comoVa(turno.esperado, turno.otro) === 'bien' ? turno.n : null)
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
      anotarFallo(e, 'microphone')
      setEstado('apagado')
      setError(tipoError(e))
      return 'fallo'
    }
  }, [apagar])

  const { n, esperado, otro } = turno ?? {}
  useEffect(() => {
    if (n === undefined) return
    oido.current?.vaciar()
    actual.current = { n, esperado: esperado!, otro: otro! }
    desde.current = performance.now() + ESPERA
    return () => {
      desde.current = Infinity
      actual.current = null
      const veredicto = oido.current?.juzgar(esperado!, otro!)
      if (veredicto) setCompases((lista) => Object.assign([...lista], { [n]: veredicto }))
    }
  }, [n, esperado, otro])

  useEffect(() => apagar, [apagar])

  return { estado, error, compases, nivel, suena: n !== undefined && logrado === n, encender, apagar }
}
