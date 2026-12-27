import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent } from 'react'
import { useModal } from '../hooks/useModal'
import { useTranslation } from '../i18n'
import { CREDITO, NOMBRE } from '../lib/app'
import { useCompra } from '../lib/compras'
import { anotarFallo } from '../lib/diagnostics'
import { pasoDeGesto } from '../lib/gesto'
import { onboardingAbierto, suscribirOnboarding, terminarOnboarding } from '../lib/onboarding'
import { nubeDisponible } from '../lib/supabase'
import { entrarConGoogle, estadoNube, suscribirNube } from '../lib/sync'
import { Herramientas, PieDePro, Puntos } from './bienvenida/Contenido'
import { Dibujo } from './bienvenida/Dibujo'
import { PASOS } from './bienvenida/pasos'
import { Boton } from './Boton'

const ultimo = PASOS.length - 1

function Panel() {
  const { t } = useTranslation()
  const { conSesion } = useSyncExternalStore(suscribirNube, estadoNube)
  const { completo } = useCompra()
  const [paso, setPaso] = useState(0)
  const [ocupado, setOcupado] = useState(false)
  const [fallo, setFallo] = useState(false)
  const dialogo = useRef<HTMLDialogElement>(null)
  const pista = useRef<HTMLDivElement>(null)
  const toque = useRef<{ x: number; y: number; t: number; fija: boolean } | null>(null)

  const conGoogle = nubeDisponible && !conSesion
  const mover = (d: number) => setPaso((p) => Math.max(0, Math.min(ultimo, p + d)))

  useModal(dialogo)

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
    if (!inicio.fija) {
      if (Math.abs(dx) < Math.max(8, Math.abs(e.clientY - inicio.y))) return
      inicio.fija = true
      e.currentTarget.setPointerCapture(e.pointerId) // no antes: el toque no llegaría al interruptor del modo zurdo
    }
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
    } catch (e) {
      anotarFallo(e, 'cloud')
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
      className="m-0 flex size-full max-h-none max-w-none flex-col bg-estuche pt-[env(safe-area-inset-top)] pb-[max(1.25rem,env(safe-area-inset-bottom))] text-hueso transition-opacity duration-150 backdrop:bg-velo motion-reduce:transition-none sm:m-auto sm:h-[min(760px,94vh)] sm:w-[440px] sm:rounded-3xl sm:border sm:border-costura starting:opacity-0 apaisado:m-0 apaisado:size-full apaisado:rounded-none apaisado:border-0 apaisado:pr-[env(safe-area-inset-right)] apaisado:pb-[max(0.75rem,env(safe-area-inset-bottom))] apaisado:pl-[env(safe-area-inset-left)]"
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
        }}
        onPointerMove={arrastrar}
        onPointerUp={soltar}
        onPointerCancel={() => { toque.current = null; colocar(null) }}
      >
        <div
          ref={pista}
          className="flex h-full transition-transform duration-200 ease-out motion-reduce:transition-none"
          style={{ transform: `translateX(-${paso * 100}%)` }}
        >
          {PASOS.map((id, i) => (
            <section key={id} inert={i !== paso} className="flex w-full shrink-0 touch-pan-y flex-col overflow-y-auto px-6">
              <div className="my-auto flex flex-col items-center gap-6 py-4 apaisado:mx-auto apaisado:w-full apaisado:max-w-[820px] apaisado:flex-row apaisado:justify-center apaisado:gap-8 [@media(max-height:640px)]:gap-4 [@media(max-height:640px)]:py-1">
                <div aria-hidden="true" className={`flex w-full items-center justify-center apaisado:w-2/5 apaisado:shrink-0 ${['privacidad', 'pro'].includes(id) ? '' : 'min-h-52'} [@media(max-height:640px)]:min-h-0 [@media(max-height:640px)]:[zoom:0.6] apaisado:![zoom:1]`}>
                  <Dibujo paso={id} />
                </div>
                <div className={`w-full ${id === 'inicio' ? 'text-center' : ''}`}>
                  {id === 'inicio' && <p className="mb-2 text-sm font-semibold text-laton" lang="en">{NOMBRE}</p>}
                  <div className="apaisado:flex apaisado:items-baseline apaisado:gap-3">
                    <h2 tabIndex={-1} className={`font-partitura text-3xl leading-tight font-semibold text-balance outline-none [@media(max-height:640px)]:text-2xl ${id === 'pro' ? 'text-laton' : ''} ${id === 'inicio' ? 'apaisado:w-full' : ''}`}>
                      <span className="sr-only">{t.bienvenida.paso(i + 1, PASOS.length)}</span>
                      {id === 'pro' ? t.pro.titulo : t.bienvenida[id].titulo}
                    </h2>
                    {id === 'pro' && <p className="mt-1 apaisado:mt-0">{completo ? t.bienvenida.pro.tuyo : t.pro.lema}</p>}
                  </div>
                  {id === 'inicio' ? (
                    <>
                      <p className="mt-3 text-pretty text-polvo">{t.bienvenida.inicio.texto}</p>
                      <Herramientas />
                    </>
                  ) : <Puntos paso={id} />}
                  {id === 'pro' && <PieDePro />}
                </div>
              </div>
              {id === 'inicio' && <p className="pb-1 text-center text-xs text-polvo" lang="en">{CREDITO}</p>}
            </section>
          ))}
        </div>
      </div>

      <div className="flex shrink-0 flex-col gap-2 px-6 pt-3 apaisado:mx-auto apaisado:w-full apaisado:max-w-[820px] apaisado:flex-row apaisado:flex-wrap apaisado:items-center apaisado:gap-x-3 apaisado:pt-1.5 apaisado:[&_button]:min-h-11">
        <div aria-hidden="true" className="mb-3 flex justify-center gap-2 apaisado:mr-3 apaisado:mb-0">
          {PASOS.map((id, i) => (
            <span key={id} className={`h-2 rounded-full transition-[width,background-color] duration-200 motion-reduce:transition-none ${i === paso ? 'w-6 bg-laton' : 'w-2 bg-costura'}`} />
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
          <Boton variante="principal" className="apaisado:flex-1" onClick={terminarOnboarding}>{t.bienvenida.empezar}</Boton>
        )}
      </div>
    </dialog>
  )
}

/** Bienvenida por pasos. Sale sola una vez y se puede repetir desde Ajustes. */
export const Onboarding = () => (useSyncExternalStore(suscribirOnboarding, onboardingAbierto) ? <Panel /> : null)
