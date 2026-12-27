import { AnimatePresence } from 'motion/react'
import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { PAR_GRATIS } from '../../datos/cambios'
import { useHoy, usePractica } from '../../hooks/usePractica'
import { useTranslation } from '../../i18n'
import { useCompra } from '../../lib/compras'
import { BPM_INICIAL, BPM_MAXIMO, BPM_META, cambiosDe, hechosHoy, planDe, type Oido } from '../../lib/entrenador'
import { anotarIntento, claveFecha, marcarTarea, type Nota } from '../../lib/practiceStore'
import { Boton } from '../Boton'
import { PantallaCompleta } from '../PantallaCompleta'
import { Oferta } from '../pro/Oferta'
import { Elegir } from './Elegir'
import { Aro, Flecha, useNombres } from './piezas'
import { Plan } from './Plan'
import { Practica } from './Practica'
import { Resultado } from './Resultado'

/** Lo que toca hoy, para la pantalla del entrenador y para su entrada en Akogi PRO. */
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
  | { vista: 'plan' }
  | { vista: 'elegir'; con?: string }
  | { vista: 'practica'; par: string; vez: number }
  | { vista: 'resultado'; par: string; logro: boolean; oido: Oido | null }
const PLAN: Paso = { vista: 'plan' }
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
    setDesde(nuevo === inicio || nuevo.vista === 'plan' ? -16 : 16)
    dialogo.current!.scrollTo(0, 0)
  }
  const practicar = (par: string) => ir(practica(par))
  // Tras un ejercicio abierto directamente, no hay nada detrás a lo que volver.
  const enInicio = paso === inicio || paso.vista === 'plan' || inicio.vista === 'practica'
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
            alQuitar={completo && de(paso.par) ? () => { anotarIntento(paso.par, de(paso.par)!.bpm, 'fuera'); ir(PLAN) } : undefined}
          />
        ) : paso.vista === 'elegir' ? (
          <Elegir con={paso.con} completo={completo} alPracticar={practicar} alBloqueo={() => setBloqueo(true)} />
        ) : resultado && paso.vista === 'resultado' ? (
          <Resultado cambio={resultado} oido={paso.oido} logro={paso.logro} siguiente={pendiente} hoy={hoy} alSeguir={practicar} alTerminar={() => (inicio === PLAN ? ir(PLAN) : alCerrar())} />
        ) : (
          <Plan plan={plan} hechos={hechos} cambios={cambios} completo={completo} hoy={hoy} alPracticar={practicar} alElegir={() => ir({ vista: 'elegir' })} alBloqueo={() => setBloqueo(true)} />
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

/** Lo primero de Akogi PRO: el cambio que toca, a un toque de empezar. La parte de arriba abre el plan entero. */
export function Entrenador() {
  const { t } = useTranslation()
  const { cambio, hablado } = useNombres()
  const { plan, hechos, cambios, pendiente } = useEntrenador()
  const [inicio, setInicio] = useState<Paso | null>(null)
  const cuantos = plan.filter((par) => hechos.has(par)).length
  const bpm = cambios.find((c) => c.par === pendiente)?.bpm ?? BPM_INICIAL

  return (
    <section className={`rounded-3xl bg-felpa ${pendiente ? 'p-4 apaisado:flex apaisado:items-center apaisado:gap-4 apaisado:p-3' : ''}`}>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setInicio(PLAN)}
        className={`flex items-center gap-4 text-left transition-colors active:bg-felpa-2 ${pendiente ? '-m-2 w-[calc(100%+1rem)] rounded-2xl p-2 apaisado:m-0 apaisado:w-auto apaisado:min-w-0 apaisado:grow' : 'min-h-16 w-full rounded-3xl px-4 py-3'}`}
      >
        {!pendiente && <Aro parte={1} />}
        <span className="min-w-0 grow">
          <span className={pendiente ? 'block text-sm text-polvo' : 'block text-lg leading-snug'}>{t.entrenador.titulo}</span>
          {pendiente ? (
            <>
              <span className="block font-partitura text-3xl leading-tight font-bold" aria-hidden="true">{cambio(pendiente)}</span>
              <span className="sr-only">{hablado(pendiente)}. </span>
              <span className="block text-sm text-polvo tabular-nums">
                {!cambios.length ? t.entrenador.entrada : `${plan.length > 1 ? `${t.entrenador.llevas(cuantos, plan.length)} · ` : ''}${t.entrenador.bpm(bpm)}`}
              </span>
            </>
          ) : (
            <span className="block text-sm text-polvo">{t.entrenador.planHecho}</span>
          )}
        </span>
        <Flecha />
      </button>
      {pendiente && (
        <Boton variante="principal" className="mt-4 min-h-14 w-full !rounded-2xl apaisado:mt-0 apaisado:min-h-12 apaisado:w-auto apaisado:shrink-0 apaisado:whitespace-nowrap" aria-haspopup="dialog" onClick={() => setInicio(practica(pendiente))}>
          {t.entrenador.practicarMinuto}
        </Boton>
      )}
      <AnimatePresence>{inicio && <Pantalla inicio={inicio} alCerrar={() => setInicio(null)} />}</AnimatePresence>
    </section>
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
