import { AnimatePresence, motion } from 'motion/react'
import { useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { PAR_GRATIS } from '../../datos/cambios'
import { useHoy, usePractica } from '../../hooks/usePractica'
import { useTranslation } from '../../i18n'
import { useCompra } from '../../lib/compras'
import { BPM_INICIAL, BPM_META, cambiosDe, hechosHoy, planDe, type Oido } from '../../lib/entrenador'
import { anotarIntento, claveFecha, marcarTarea, type Nota } from '../../lib/practiceStore'
import { Boton } from '../Boton'
import { Hoja } from '../practica/Hoja'
import { Completo } from './Completo'
import { Elegir } from './Elegir'
import { Aro, useNombres } from './piezas'
import { Plan } from './Plan'
import { Practica } from './Practica'
import { Resultado } from './Resultado'

/** Lo que toca hoy, para la pantalla del entrenador y para su entrada en Rutina. */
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
  const id = useId()
  const de = (par: string) => cambios.find((c) => c.par === par)

  // showModal atrapa el foco, y close lo devuelve al botón de origen.
  useLayoutEffect(() => {
    const d = dialogo.current!
    d.showModal()
    document.documentElement.style.overflow = 'hidden'
    return () => {
      d.close()
      document.documentElement.style.overflow = ''
    }
  }, [])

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
  const valorar = (par: string, bpm: number, nota: Nota, oido: Oido | null) => {
    const antes = de(par)?.dominado
    anotarIntento(par, bpm, nota)
    // Con esto acaba el plan de hoy: la tarea de la rutina se marca con los minutos practicados.
    if (pendiente === par && plan.every((otro) => otro === par || hechos.has(otro)))
      marcarTarea(TAREA, intentos.filter((i) => i.nota !== 'fuera' && claveFecha(new Date(i.momento)) === hoy).length + 1)
    // El almacén ya está al día; esta pantalla se entera al volver a dibujarse, junto con el paso nuevo.
    ir({ vista: 'resultado', par, oido, logro: !antes && nota === 'bien' && bpm >= BPM_META })
  }

  const titulo = paso.vista === 'practica' ? nombre(paso.par) : paso.vista === 'elegir' ? t.entrenador.elegir : t.entrenador.titulo
  const resultado = paso.vista === 'resultado' && de(paso.par)

  return (
    <motion.dialog
      ref={dialogo}
      aria-labelledby={id}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return // lo que se cierra es el panel de encima
        e.preventDefault()
        atras()
      }}
      className="fixed inset-0 m-0 size-full max-h-none max-w-none overflow-x-hidden overflow-y-auto overscroll-contain bg-estuche text-hueso backdrop:bg-transparent"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 24, transition: { duration: 0.12, ease: 'easeIn' } }}
      transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
    >
      <div className="mx-auto flex min-h-full w-full max-w-[480px] flex-col px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] apaisado:max-w-[900px] apaisado:pr-[max(1.25rem,env(safe-area-inset-right))] apaisado:pl-[max(1.25rem,env(safe-area-inset-left))] apaisado:pb-3">
        <header className="mb-4 flex items-center gap-1 apaisado:mb-1">
          <button
            type="button"
            aria-label={enInicio ? t.cerrar : t.bienvenida.atras}
            onClick={atras}
            className="-ml-3 flex size-12 shrink-0 items-center justify-center rounded-full text-polvo transition-colors hover:bg-felpa hover:text-hueso"
          >
            <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={enInicio ? 'M4 4L16 16M16 4L4 16' : 'M12.500 4L6.500 10L12.500 16'} />
            </svg>
          </button>
          <h2 id={id} className="min-w-0 truncate text-lg font-semibold">
            {paso.vista === 'practica' ? <><span aria-hidden="true">{titulo}</span><span className="sr-only">{hablado(paso.par)}</span></> : titulo}
          </h2>
        </header>

        <div key={'vez' in paso ? paso.vez : paso.vista} className="entrar flex grow flex-col" style={{ '--desde': `${desde}px` } as CSSProperties}>
          {paso.vista === 'practica' ? (
            <Practica
              par={paso.par}
              cambio={de(paso.par)}
              frenar={frenar}
              alValorar={(bpm, nota, oido) => valorar(paso.par, bpm, nota, oido)}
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
      </div>
      <Hoja titulo={t.entrenador.completo.titulo} abierta={bloqueo} alCerrar={() => setBloqueo(false)}>
        <Completo alSeguir={() => setBloqueo(false)} />
      </Hoja>
    </motion.dialog>
  )
}

const Flecha = () => (
  <svg viewBox="0 0 20 20" className="size-5 shrink-0 text-polvo" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7.500 4L13.500 10L7.500 16" />
  </svg>
)

/** Lo primero de Rutina: el cambio que toca, a un toque de empezar. La parte de arriba abre el plan entero. */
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
