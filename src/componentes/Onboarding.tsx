import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { posicionesDe } from '../datos/acordes'
import { useNotas } from '../hooks/useNotas'
import { IDIOMAS, useTranslation } from '../i18n'
import { CREDITO, NOMBRE } from '../lib/app'
import { pasoDeGesto } from '../lib/gesto'
import { onboardingAbierto, suscribirOnboarding, terminarOnboarding } from '../lib/onboarding'
import { nubeDisponible } from '../lib/supabase'
import { entrarConGoogle, estadoNube, suscribirNube } from '../lib/sync'
import { TEMAS } from '../lib/tema'
import { Boton } from './Boton'
import { Diapason } from './Diapason'
import { Mascota } from './practica/Mascota'

const TARJETA = 'rounded-2xl bg-felpa p-4'
const SIN_PULSAR = [0, 0, 0, 0, 0, 0]
const CALOR = [0, 1, 0, 2, 1, 3, 0, 2, 4, 1, 0, 1, 2, 0, 3, 2, 4, 3, 1, 2, 0, 3, 4, 2, 3, 4, 4]

function VistaTiempoYTono() {
  const { t } = useTranslation()
  const { principal } = useNotas()
  return (
    <div className="grid w-full grid-cols-2 gap-3 text-center">
      <div className={TARJETA}>
        <p className="font-partitura text-5xl font-bold">90</p>
        <p className="text-sm text-polvo">BPM</p>
        <div className="mt-5 flex h-4 items-center justify-center gap-2.5">
          {[0, 1, 2, 3].map((i) => <span key={i} className={`rounded-full ${i ? 'size-2.5 bg-costura' : 'size-4 bg-laton'}`} />)}
        </div>
      </div>
      <div className={TARJETA}>
        <p className="font-partitura text-5xl font-bold text-afinado">{principal('E2')}</p>
        <p className="text-sm text-afinado">{t.afinador.afinada}</p>
        <div className="mt-5 flex h-4 items-center justify-between">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => <span key={i} className={`w-0.5 ${i === 3 ? 'h-4 bg-afinado' : 'h-2 bg-polvo'}`} />)}
        </div>
      </div>
    </div>
  )
}

function VistaRutina() {
  const { t } = useTranslation()
  const tareas = Object.values(t.practica.tareasIniciales).slice(0, 2)
  return (
    <div className="flex w-full flex-col gap-2">
      <p className="text-right text-sm font-semibold text-laton">{t.practica.anadir}</p>
      {tareas.map((tarea, i) => (
        <div key={tarea} className={`flex items-center gap-3 ${TARJETA}`}>
          <span className={`flex size-7 shrink-0 items-center justify-center rounded-full ${i ? 'border-2 border-costura' : 'bg-laton text-palisandro'}`}>
            {!i && (
              <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 10.500L8.500 15L16 6" />
              </svg>
            )}
          </span>
          <span className={i ? '' : 'text-polvo'}>{tarea}</span>
        </div>
      ))}
      <p className="mt-1 rounded-lg border border-laton p-2.5 text-center text-sm font-semibold text-laton">+ {t.practica.registrar}</p>
    </div>
  )
}

const VistaPerfil = () => (
  <div className={`flex w-full flex-col items-center gap-5 ${TARJETA}`}>
    <div className="grid grid-cols-9 gap-1.5">
      {CALOR.map((n, i) => <span key={i} className="size-5 rounded" style={{ background: `var(--calor-${n})` }} />)}
    </div>
    <div className="flex gap-3">
      {TEMAS.map((id) => (
        <span key={id} data-theme={id} className="flex size-9 items-center justify-center rounded-full border border-costura bg-estuche">
          <span className="size-4 rounded-full bg-laton" />
        </span>
      ))}
    </div>
    <p className="text-sm text-polvo">{IDIOMAS.map(({ nombre }) => nombre).join(' · ')}</p>
  </div>
)

/** Dispositivo, micrófono y Google, en el orden de t.bienvenida.privacidad. */
const ICONOS_PRIVACIDAD = [
  'M8 2.500H16A2 2 0 0 1 18 4.500V19.500A2 2 0 0 1 16 21.500H8A2 2 0 0 1 6 19.500V4.500A2 2 0 0 1 8 2.500ZM11 18.500H13',
  'M12 3A3 3 0 0 1 15 6V11A3 3 0 0 1 9 11V6A3 3 0 0 1 12 3ZM5.500 11A6.500 6.500 0 0 0 18.500 11M12 17.500V21M9 21H15',
  'M18.400 6.600A8.500 8.500 0 1 0 20.500 12H12.500',
]

const VistaPrivacidad = () => (
  <svg viewBox="0 0 96 104" className="h-24" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d="M48 6L86 20V48C86 72 70 90 48 98C26 90 10 72 10 48V20Z" fill="var(--felpa)" stroke="var(--laton)" strokeWidth={4} />
    <path d="M32 52L44 64L66 40" stroke="var(--afinado)" strokeWidth={6} />
  </svg>
)

function Panel() {
  const { t } = useTranslation()
  const { conSesion } = useSyncExternalStore(suscribirNube, estadoNube)
  const [paso, setPaso] = useState(0)
  const [ocupado, setOcupado] = useState(false)
  const [fallo, setFallo] = useState(false)
  const dialogo = useRef<HTMLDialogElement>(null)
  const pista = useRef<HTMLDivElement>(null)
  const toque = useRef<{ x: number; y: number; t: number; fija: boolean } | null>(null)

  const vistas: ReactNode[] = [
    <Mascota animo="contenta" />,
    <VistaTiempoYTono />,
    <div className="w-44"><Diapason posicion={posicionesDe(0, 'major')[0]} pulsaciones={SIN_PULSAR} descripcion="" /></div>,
    <VistaRutina />,
    <VistaPrivacidad />,
    <VistaPerfil />,
  ]
  const ultimo = vistas.length - 1
  const privacidad = ultimo - 1
  const conGoogle = nubeDisponible && !conSesion
  const mover = (d: number) => setPaso((p) => Math.max(0, Math.min(ultimo, p + d)))

  // showModal atrapa el foco, y close lo devuelve a donde estaba.
  useLayoutEffect(() => {
    const d = dialogo.current!
    const raiz = document.documentElement.style
    const previo = raiz.overflow
    d.showModal()
    raiz.overflow = 'hidden'
    return () => {
      d.close()
      raiz.overflow = previo
    }
  }, [])

  // El lector de pantalla anuncia cada paso al llegar a su título.
  useEffect(() => {
    pista.current!.querySelectorAll('h2')[paso].focus({ preventScroll: true })
  }, [paso])

  const teclas = (e: KeyboardEvent) => {
    e.stopPropagation() // los atajos de la vista de fondo no deben responder
    if (e.key === 'ArrowRight') mover(1)
    if (e.key === 'ArrowLeft') mover(-1)
  }
  /** Lleva la pista con el dedo, sin pasar por React en cada movimiento; null la suelta. */
  const colocar = (dx: number | null) => {
    const estilo = pista.current!.style
    estilo.transition = dx === null ? '' : 'none'
    estilo.transform = dx === null ? `translateX(-${paso * 100}%)` : `translateX(calc(-${paso * 100}% + ${dx}px))`
  }
  const arrastrar = (e: PointerEvent) => {
    const inicio = toque.current
    if (!inicio) return
    const dx = e.clientX - inicio.x
    if (!inicio.fija && Math.abs(dx) < Math.max(8, Math.abs(e.clientY - inicio.y))) return
    inicio.fija = true
    colocar((dx > 0 ? paso === 0 : paso === ultimo) ? dx * 0.15 : dx) // en los extremos opone resistencia
  }
  const soltar = (e: PointerEvent) => {
    const inicio = toque.current
    if (!inicio) return
    toque.current = null
    colocar(null)
    const dx = e.clientX - inicio.x
    mover(pasoDeGesto(dx, e.clientY - inicio.y, (dx / Math.max(1, e.timeStamp - inicio.t)) * 1000))
  }
  const google = async () => {
    setOcupado(true)
    setFallo(false)
    try {
      if (await entrarConGoogle()) terminarOnboarding()
      else setOcupado(false)
    } catch {
      setFallo(true)
      setOcupado(false)
    }
  }

  return (
    <dialog
      ref={dialogo}
      aria-label={t.bienvenida.etiqueta}
      onKeyDown={teclas}
      onCancel={(e) => { e.preventDefault(); terminarOnboarding() }}
      className="m-0 flex size-full max-h-none max-w-none flex-col bg-estuche pt-[env(safe-area-inset-top)] pb-[max(1.25rem,env(safe-area-inset-bottom))] text-hueso transition-opacity duration-300 backdrop:bg-velo motion-reduce:transition-none sm:m-auto sm:h-[min(700px,94dvh)] sm:w-[440px] sm:rounded-3xl sm:border sm:border-costura starting:opacity-0 apaisado:m-0 apaisado:size-full apaisado:rounded-none apaisado:border-0 apaisado:pr-[env(safe-area-inset-right)] apaisado:pb-[max(0.75rem,env(safe-area-inset-bottom))] apaisado:pl-[env(safe-area-inset-left)]"
    >
      <div className="flex shrink-0 justify-between px-3 pt-3 apaisado:relative apaisado:z-10 apaisado:-mb-4 apaisado:pt-1">
        <button type="button" onClick={() => mover(-1)} className={`min-h-11 rounded-full px-3 text-polvo transition-colors hover:text-hueso ${paso ? '' : 'invisible'}`}>
          {t.bienvenida.atras}
        </button>
        <button type="button" onClick={terminarOnboarding} className={`min-h-11 rounded-full px-3 text-polvo transition-colors hover:text-hueso ${paso < ultimo ? '' : 'invisible'}`}>
          {t.bienvenida.omitir}
        </button>
      </div>

      <div
        className="min-h-0 grow touch-pan-y overflow-clip select-none"
        onPointerDown={(e) => {
          toque.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, fija: false }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={arrastrar}
        onPointerUp={soltar}
        onPointerCancel={() => { toque.current = null; colocar(null) }}
      >
        <div
          ref={pista}
          className="flex h-full transition-transform duration-300 ease-out motion-reduce:transition-none"
          style={{ transform: `translateX(-${paso * 100}%)` }}
        >
          {vistas.map((vista, i) => (
            <section key={i} inert={i !== paso} className="flex w-full shrink-0 touch-pan-y flex-col overflow-y-auto px-6">
              <div className="my-auto flex flex-col items-center gap-7 py-4 apaisado:mx-auto apaisado:w-full apaisado:max-w-[820px] apaisado:flex-row apaisado:justify-center [@media(max-height:640px)]:gap-4 [@media(max-height:640px)]:py-1">
                <div aria-hidden="true" className={`flex w-full items-center justify-center ${i === privacidad ? 'apaisado:hidden' : 'min-h-52 apaisado:w-2/5 apaisado:shrink-0'} [@media(max-height:640px)]:min-h-0 [@media(max-height:640px)]:[zoom:0.6]`}>{vista}</div>
                <div className="text-center">
                  {i === 0 && <p className="mb-2 text-sm font-semibold text-laton" lang="en">{NOMBRE}</p>}
                  <h2 tabIndex={-1} className="font-partitura text-3xl font-semibold text-balance outline-none [@media(max-height:640px)]:text-2xl apaisado:!text-xl">
                    <span className="sr-only">{t.bienvenida.paso(i + 1, vistas.length)}</span>
                    {t.bienvenida.pasos[i].titulo}
                  </h2>
                  <p className="mt-3 text-pretty text-polvo apaisado:mt-1.5 apaisado:text-sm">{t.bienvenida.pasos[i].texto}</p>
                  {i === privacidad && (
                    <ul className="mt-5 flex flex-col gap-2 text-left text-sm apaisado:mt-2 apaisado:flex-row apaisado:text-xs apaisado:leading-snug">
                      {t.bienvenida.privacidad.map(({ titulo, texto }, n) => (
                        <li key={titulo} className="flex items-center gap-3.5 rounded-xl bg-felpa px-4 py-3 apaisado:flex-1 apaisado:items-start apaisado:gap-2 apaisado:px-2.5 apaisado:py-2">
                          <svg viewBox="0 0 24 24" className="size-7 shrink-0 text-laton apaisado:size-5" fill="none" stroke="currentColor" strokeWidth={n === 2 ? 2.6 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d={ICONOS_PRIVACIDAD[n]} />
                          </svg>
                          <span>
                            <strong className="block font-semibold">{titulo}</strong>
                            <span className="text-polvo">{texto}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {i === ultimo && conGoogle && <p className="mt-3 text-sm text-pretty text-polvo apaisado:mt-2 apaisado:text-xs">{t.bienvenida.googleDetalle}</p>}
                </div>
              </div>
              {i === 0 && <p className="pb-1 text-center text-xs text-polvo" lang="en">{CREDITO}</p>}
            </section>
          ))}
        </div>
      </div>

      <div className="flex shrink-0 flex-col gap-2 px-6 pt-3 apaisado:mx-auto apaisado:w-full apaisado:max-w-[820px] apaisado:flex-row apaisado:flex-wrap apaisado:items-center apaisado:gap-x-3 apaisado:pt-1.5 apaisado:[&_button]:min-h-11">
        <div aria-hidden="true" className="mb-3 flex justify-center gap-2 apaisado:mr-3 apaisado:mb-0">
          {vistas.map((_, i) => (
            <span key={i} className={`h-2 rounded-full transition-all duration-300 motion-reduce:transition-none ${i === paso ? 'w-6 bg-laton' : 'w-2 bg-costura'}`} />
          ))}
        </div>
        {fallo && <p role="alert" className="text-center text-sm text-alto apaisado:order-first apaisado:w-full">{t.nube.fallo}</p>}
        {paso < ultimo ? (
          <Boton variante="principal" className="apaisado:flex-1" onClick={() => mover(1)}>{t.bienvenida.siguiente}</Boton>
        ) : conGoogle ? (
          <>
            <Boton variante="principal" className="apaisado:min-w-0 apaisado:flex-1 apaisado:!px-3 apaisado:text-sm" disabled={ocupado} onClick={google}>{t.nube.entrar}</Boton>
            <Boton className="apaisado:min-w-0 apaisado:flex-1 apaisado:!px-3 apaisado:text-sm" onClick={terminarOnboarding}>{t.bienvenida.sinCuenta}</Boton>
          </>
        ) : (
          <Boton variante="principal" className="apaisado:flex-1" onClick={terminarOnboarding}>{t.practica.listo}</Boton>
        )}
      </div>
    </dialog>
  )
}

/** Bienvenida por pasos. Sale sola una vez y se puede repetir desde Ajustes. */
export const Onboarding = () => (useSyncExternalStore(suscribirOnboarding, onboardingAbierto) ? <Panel /> : null)
