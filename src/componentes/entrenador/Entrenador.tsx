import { AnimatePresence } from 'motion/react'
import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { PAR_GRATIS } from '../../datos/cambios'
import { useHoy, usePractica } from '../../hooks/usePractica'
import { useTranslation } from '../../i18n'
import { useCompra } from '../../lib/compras'
import { BPM_MAXIMO, BPM_META, cambiosDe, hechosHoy, planDe, type Oido } from '../../lib/entrenador'
import { anotarIntento, claveFecha, marcarTarea, type Nota } from '../../lib/practiceStore'
import { Boton } from '../Boton'
import { PantallaCompleta } from '../PantallaCompleta'
import { Oferta } from '../pro/Oferta'
import { Elegir } from './Elegir'
import { useNombres } from './piezas'
import { Plan } from './Plan'
import { Practica } from './Practica'
import { Resultado } from './Resultado'

/** Lo que toca hoy, para la pestaña del entrenador y para lo que se abre encima. */
function useEntrenador() {
  const { intentos } = usePractica().datos
  const { completo } = useCompra()
  const hoy = useHoy()
  return useMemo(() => {
    const plan = completo ? planDe(intentos, hoy) : [PAR_GRATIS]
    const hechos = hechosHoy(intentos, hoy)
    return { hoy, intentos, completo, plan, hechos, cambios: cambiosDe(intentos), pendiente: plan.find((par) => !hechos.has(par)) }
  }, [intentos, completo, hoy])
}

/** La tarea «Cambio de acordes» con la que empieza la rutina (progreso.ts). */
const TAREA = 'cambios'

type Paso =
  | { vista: 'elegir'; con?: string }
  | { vista: 'practica'; par: string; vez: number }
  | { vista: 'resultado'; par: string; logro: boolean; oido: Oido | null }
const practica = (par: string): Paso => ({ vista: 'practica', par, vez: Date.now() })

/** `inicio` es donde se abre, y adonde se vuelve con «atrás». */
function Pantalla({ inicio, alCerrar }: { inicio: Paso; alCerrar: () => void }) {
  const { t } = useTranslation()
  const { cambio: nombre, hablado } = useNombres()
  const { hoy, intentos, completo, plan, hechos, cambios, pendiente } = useEntrenador()
  const [paso, setPaso] = useState(inicio)
  const [bloqueo, setBloqueo] = useState(false)
  const [desde, setDesde] = useState(0) // de qué lado entra cada paso
  const dialogo = useRef<HTMLDialogElement>(null)
  const frenar = useRef<(() => void) | null>(null)
  const de = (par: string) => cambios.find((c) => c.par === par)

  const ir = (nuevo: Paso) => {
    setPaso(nuevo)
    setDesde(nuevo === inicio ? -16 : 16)
    dialogo.current!.scrollTo(0, 0)
  }
  const practicar = (par: string) => ir(practica(par))
  // Tras un ejercicio abierto directamente, no hay nada detrás a lo que volver.
  const enInicio = paso === inicio || inicio.vista === 'practica'
  const atras = () => {
    if (frenar.current) frenar.current()
    else if (enInicio) alCerrar()
    else ir(inicio)
  }
  /** Devuelve si se sigue tocando, con el tempo `salto` más rápido, en vez de enseñar el resultado. */
  const valorar = (par: string, bpm: number, nota: Nota, oido: Oido | null, salto?: number) => {
    const antes = de(par)?.dominado
    anotarIntento(par, bpm, nota, salto)
    // Con esto acaba el plan de hoy: la tarea de la rutina se marca con los minutos practicados.
    if (pendiente === par && plan.every((otro) => otro === par || hechos.has(otro)))
      marcarTarea(TAREA, intentos.filter((i) => i.nota !== 'fuera' && claveFecha(new Date(i.momento)) === hoy).length + 1)
    const logro = !antes && nota === 'bien' && bpm >= BPM_META
    if (salto && !logro && bpm < BPM_MAXIMO) return true
    // El almacén ya está al día; esta pantalla se entera al volver a dibujarse, junto con el paso nuevo.
    ir({ vista: 'resultado', par, oido, logro })
    return false
  }

  const titulo = paso.vista === 'practica' ? nombre(paso.par) : paso.vista === 'elegir' ? t.entrenador.elegir : t.entrenador.titulo
  const resultado = paso.vista === 'resultado' && de(paso.par)

  return (
    <PantallaCompleta
      dialogo={dialogo}
      cierra={enInicio}
      alVolver={atras}
      titulo={paso.vista === 'practica' ? <><span aria-hidden="true">{titulo}</span><span className="sr-only">{hablado(paso.par)}</span></> : titulo}
    >
      <div key={'vez' in paso ? paso.vez : paso.vista} className="entrar flex grow flex-col" style={{ '--desde': `${desde}px` } as CSSProperties}>
        {paso.vista === 'practica' ? (
          <Practica
            par={paso.par}
            cambio={de(paso.par)}
            completo={completo}
            frenar={frenar}
            alBloqueo={() => setBloqueo(true)}
            alValorar={(bpm, nota, oido, salto) => valorar(paso.par, bpm, nota, oido, salto)}
            alQuitar={completo && de(paso.par) ? () => { anotarIntento(paso.par, de(paso.par)!.bpm, 'fuera'); alCerrar() } : undefined}
          />
        ) : paso.vista === 'elegir' ? (
          <Elegir con={paso.con} completo={completo} alPracticar={practicar} alBloqueo={() => setBloqueo(true)} />
        ) : resultado && (
          <Resultado cambio={resultado} oido={paso.oido} logro={paso.logro} siguiente={pendiente} hoy={hoy} alSeguir={practicar} alTerminar={alCerrar} />
        )}
      </div>
      <AnimatePresence>{bloqueo && <Oferta alCerrar={() => setBloqueo(false)} />}</AnimatePresence>
    </PantallaCompleta>
  )
}

/** Practica un cambio concreto sin pasar por el plan. */
export function PracticarCambio({ par, alCerrar }: { par: string; alCerrar: () => void }) {
  const [inicio] = useState(() => practica(par))
  return <Pantalla inicio={inicio} alCerrar={alCerrar} />
}

/** La pestaña de Akogi PRO: el plan de hoy. Practicar y elegir acordes ocupan toda la pantalla. */
export function VistaEntrenador() {
  const { hoy, plan, hechos, cambios } = useEntrenador()
  const [inicio, setInicio] = useState<Paso | null>(null)
  return (
    <div className="mx-auto w-full max-w-[480px] apaisado:max-w-[860px] apaisado:pt-2">
      <Plan plan={plan} hechos={hechos} cambios={cambios} hoy={hoy} alPracticar={(par) => setInicio(practica(par))} alElegir={() => setInicio({ vista: 'elegir' })} />
      <AnimatePresence>{inicio && <Pantalla inicio={inicio} alCerrar={() => setInicio(null)} />}</AnimatePresence>
    </div>
  )
}

/** Abre el entrenador para practicar un acorde concreto con otro. */
export function BotonPracticar({ cifra }: { cifra: string }) {
  const { t } = useTranslation()
  const [inicio, setInicio] = useState<Paso | null>(null)
  return (
    <>
      <Boton className="min-h-14 !px-2" aria-haspopup="dialog" onClick={() => setInicio({ vista: 'elegir', con: cifra })}>{t.acordes.practicar}</Boton>
      <AnimatePresence>{inicio && <Pantalla inicio={inicio} alCerrar={() => setInicio(null)} />}</AnimatePresence>
    </>
  )
}
