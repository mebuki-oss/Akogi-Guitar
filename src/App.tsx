import { AnimatePresence, MotionConfig, motion, useDragControls } from 'motion/react'
import { useEffect, useState, type CSSProperties, type PointerEvent } from 'react'
import { adelantarSonido } from './audio/carga'
import { useTranslation } from './i18n'
import { useBotonAtras } from './hooks/useBotonAtras'
import { quitarCarga } from './lib/carga'
import { useCompra } from './lib/compras'
import { pasoDeGesto } from './lib/gesto'
import { Logo } from './componentes/practica/Mascota'
import { Onboarding } from './componentes/Onboarding'
import { Pestanas } from './componentes/Pestanas'
import { AvisoAlAbrir } from './componentes/pro/AvisoAlAbrir'
import { Pro } from './componentes/pro/Pro'
import { Acordes } from './pestanas/Acordes'
import { Afinador } from './pestanas/Afinador'
import { Metronomo } from './pestanas/Metronomo'
import { Perfil } from './pestanas/Perfil'
import { VistaRutina } from './pestanas/Rutina'

const PESTANAS = [
  { id: 'metronomo', Vista: Metronomo },
  { id: 'afinador', Vista: Afinador },
  { id: 'acordes', Vista: Acordes },
  { id: 'rutina', Vista: VistaRutina },
] as const
/** Perfil se abre con su icono, no con una pestaña; va detrás de la última. */
const VISTAS = [...PESTANAS, { id: 'perfil', Vista: Perfil }] as const
const PERFIL = PESTANAS.length

export function App() {
  const { t } = useTranslation()
  const [{ indice, direccion }, setNavegacion] = useState({ indice: 0, direccion: 0 })
  const { id, Vista } = VISTAS[indice]
  const [pro, setPro] = useState(false)
  const { completo } = useCompra()
  const abrirPro = () => setPro(true)
  const ir = (i: number) => {
    if (i === indice) return
    setNavegacion({ indice: i, direccion: i > indice ? 1 : -1 })
    window.scrollTo(0, 0)
  }
  // Con el dedo se pasa de una pestaña a otra; Perfil queda fuera.
  const arrastre = useDragControls()
  const hay = (paso: number) => indice < PERFIL && PESTANAS[indice + paso] !== undefined
  const tocar = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' || indice === PERFIL) return
    if ((e.target as Element).closest('input, textarea, select, dialog, [data-sin-deslizar]')) return
    arrastre.start(e)
  }
  useBotonAtras(indice === 0, () => ir(0))
  useEffect(quitarCarga, [])
  useEffect(adelantarSonido, [])

  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-5 sm:px-8 apaisado:pr-[max(1.25rem,env(safe-area-inset-right))] apaisado:pb-[env(safe-area-inset-bottom)] apaisado:pl-[max(1.25rem,env(safe-area-inset-left))]">
        <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-4 pt-6 md:flex-nowrap apaisado:flex-nowrap apaisado:gap-x-2 apaisado:pt-2">
          <h1 className="flex grow items-center gap-2.5 font-partitura text-2xl font-semibold apaisado:text-xl">
            <Logo className="h-9 w-auto shrink-0 apaisado:h-7" />
            Akogi
          </h1>
          <button type="button" aria-label={t.pro.titulo} aria-haspopup="dialog" onClick={abrirPro} className="group -my-1.5 flex min-h-11 shrink-0 items-center md:order-last apaisado:order-last">
            <span className={`rounded-full border border-laton px-2.5 py-0.5 text-sm font-bold tracking-wide transition-[filter] group-hover:brightness-110 ${completo ? 'bg-laton text-palisandro' : 'text-laton'}`}>PRO</span>
          </button>
          {/* En vertical van debajo del nombre y de PRO; si hay ancho, en medio. */}
          <div className="flex w-full items-center gap-1 md:w-auto md:gap-3 apaisado:w-auto apaisado:gap-2">
            <Pestanas
              etiqueta={t.herramientas}
              pestanas={PESTANAS.map((p) => ({ id: p.id, etiqueta: t.pestanas[p.id] }))}
              actual={indice}
              alCambiar={ir}
            />
            <button
              type="button"
              id="pestana-perfil"
              aria-label={t.pestanas.perfil}
              aria-current={indice === PERFIL ? 'page' : undefined}
              onClick={() => ir(PERFIL)}
              className={`-my-1.5 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-felpa ${indice === PERFIL ? 'bg-felpa text-laton' : 'text-polvo hover:text-hueso'}`}
            >
              <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden="true">
                <circle cx={12} cy={8.5} r={4} />
                <path d="M4.5 20C5.5 16.5 8.500 15 12 15S18.500 16.500 19.500 20" />
              </svg>
            </button>
          </div>
        </header>
        <main className="flex grow touch-pan-y items-center py-8 apaisado:py-2" onPointerDown={tocar}>
          <motion.section
            key={id}
            id={`panel-${id}`}
            role={indice === PERFIL ? undefined : 'tabpanel'}
            aria-labelledby={`pestana-${id}`}
            className={`w-full ${id === 'rutina' ? 'self-start' : ''}`}
            drag={indice === PERFIL ? false : 'x'}
            dragListener={false}
            dragControls={arrastre}
            dragDirectionLock
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={{ left: hay(1) ? 0.6 : 0.12, right: hay(-1) ? 0.6 : 0.12 }}
            onDragEnd={(_, { offset, velocity }) => {
              const paso = pasoDeGesto(offset.x, offset.y, velocity.x)
              if (paso && hay(paso)) ir(indice + paso)
            }}
          >
            {/* La vista nueva sale en el acto; la animación es de CSS y no espera a que termine de montarse. */}
            <div className={direccion ? 'entrar' : undefined} style={{ '--desde': `${direccion * 20}px` } as CSSProperties}>
              <Vista tapada={pro} alPro={abrirPro} />
            </div>
          </motion.section>
        </main>
      </div>
      <AnimatePresence>{pro && <Pro alCerrar={() => setPro(false)} />}</AnimatePresence>
      <AvisoAlAbrir alVer={abrirPro} />
      <Onboarding />
    </MotionConfig>
  )
}
