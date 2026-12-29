import { AnimatePresence, MotionConfig, motion, useDragControls } from 'motion/react'
import { useEffect, useState, type CSSProperties, type PointerEvent } from 'react'
import { adelantarSonido } from './audio/carga'
import { useTranslation } from './i18n'
import { useAvisoTocado } from './hooks/useAvisoTocado'
import { useBotonAtras } from './hooks/useBotonAtras'
import { quitarCarga } from './lib/carga'
import { useCompra } from './lib/compras'
import { anotarSuceso } from './lib/diagnostics'
import { pasoDeGesto } from './lib/gesto'
import { VistaCanciones } from './componentes/canciones/Canciones'
import { VistaEntrenador } from './componentes/entrenador/Entrenador'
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

const BASICAS = [
  { id: 'metronomo', Vista: Metronomo },
  { id: 'afinador', Vista: Afinador },
  { id: 'acordes', Vista: Acordes },
  { id: 'rutina', Vista: VistaRutina },
] as const
/** Con Akogi PRO, lo que no está en ningún otro apartado tiene su pestaña, y el botón PRO sobra. */
const CON_PRO = [...BASICAS, { id: 'entrenador', Vista: VistaEntrenador }, { id: 'canciones', Vista: VistaCanciones }] as const
/** Perfil se abre con su icono, no con una pestaña; va detrás de la última. */
const PERFIL = { id: 'perfil', Vista: Perfil } as const
type IdVista = (typeof CON_PRO)[number]['id'] | 'perfil'
/** Las que tienen una lista empiezan arriba; las demás van centradas. */
const DESDE_ARRIBA: IdVista[] = ['rutina', 'entrenador', 'canciones']

export function App() {
  const { t } = useTranslation()
  const { completo } = useCompra()
  const pestanas = completo ? CON_PRO : BASICAS
  const vistas = [...pestanas, PERFIL]
  const [{ abierta, direccion }, setNavegacion] = useState<{ abierta: IdVista; direccion: number }>({ abierta: 'metronomo', direccion: 0 })
  // Si se devuelve la compra, sus pestañas desaparecen: se vuelve a la primera.
  const indice = Math.max(0, vistas.findIndex((v) => v.id === abierta))
  const { id, Vista } = vistas[indice]
  const enPerfil = id === 'perfil'
  const [pro, setPro] = useState(false)
  const abrirPro = () => setPro(true)
  const ir = (i: number) => {
    if (i === indice) return
    anotarSuceso(`tab_${vistas[i].id}`)
    setNavegacion({ abierta: vistas[i].id, direccion: i > indice ? 1 : -1 })
    window.scrollTo(0, 0)
  }
  // Con el dedo se pasa de una pestaña a otra; Perfil queda fuera.
  const arrastre = useDragControls()
  const hay = (paso: number) => !enPerfil && pestanas[indice + paso] !== undefined
  const tocar = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' || enPerfil) return
    if ((e.target as Element).closest('input, textarea, select, dialog, [data-sin-deslizar]')) return
    arrastre.start(e)
  }
  useBotonAtras(indice === 0, () => ir(0))
  useAvisoTocado((pestana) => {
    const i = vistas.findIndex((v) => v.id === pestana)
    if (i < 0) return
    setPro(false)
    ir(i)
  })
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
          {!completo && (
            <button type="button" aria-label={t.pro.titulo} aria-haspopup="dialog" onClick={abrirPro} className="group -my-1.5 flex min-h-11 shrink-0 items-center md:order-last apaisado:order-last">
              <span className="rounded-full border border-laton px-2.5 py-0.5 text-sm font-bold tracking-wide text-laton transition-[filter] group-hover:brightness-110">PRO</span>
            </button>
          )}
          {/* En vertical van debajo del nombre y de PRO; si hay ancho, en medio. Perfil no se desplaza con las pestañas. */}
          <div className="flex w-full min-w-0 items-center gap-1 md:w-auto md:gap-3 apaisado:w-auto apaisado:gap-2">
            <Pestanas
              etiqueta={t.herramientas}
              pestanas={pestanas.map((p) => ({ id: p.id, etiqueta: t.pestanas[p.id] }))}
              actual={indice}
              alCambiar={ir}
            />
            <button
              type="button"
              id="pestana-perfil"
              aria-label={t.pestanas.perfil}
              aria-current={enPerfil ? 'page' : undefined}
              onClick={() => ir(pestanas.length)}
              className={`-my-1.5 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-felpa ${enPerfil ? 'bg-felpa text-laton' : 'text-polvo hover:text-hueso'}`}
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
            role={enPerfil ? undefined : 'tabpanel'}
            aria-labelledby={`pestana-${id}`}
            className={`w-full ${DESDE_ARRIBA.includes(id) ? 'self-start' : ''}`}
            drag={enPerfil ? false : 'x'}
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
