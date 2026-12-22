import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from './i18n'
import { Logo } from './componentes/practica/Mascota'
import { Pestanas } from './componentes/Pestanas'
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

const variantes = {
  entrar: (d: number) => ({ opacity: 0, x: d * 48 }),
  centro: { opacity: 1, x: 0 },
  salir: (d: number) => ({ opacity: 0, x: d * -48 }),
}

export function App() {
  const { t } = useTranslation()
  const [{ indice, direccion }, setNavegacion] = useState({ indice: 0, direccion: 1 })
  const { id, Vista } = VISTAS[indice]
  const ir = (i: number) => i !== indice && setNavegacion({ indice: i, direccion: i > indice ? 1 : -1 })

  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 sm:px-8">
        <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-4 pt-6 sm:flex-nowrap">
          <h1 className="flex grow items-center gap-2.5 font-partitura text-2xl font-semibold">
            <Logo className="h-9 w-auto shrink-0" />
            Akogi
          </h1>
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
        </header>
        <main className="flex grow items-center py-8">
          <AnimatePresence mode="wait" initial={false} custom={direccion}>
            <motion.section
              key={id}
              id={`panel-${id}`}
              role={indice === PERFIL ? undefined : 'tabpanel'}
              aria-labelledby={`pestana-${id}`}
              className={`w-full ${id === 'rutina' ? 'self-start' : ''}`}
              custom={direccion}
              variants={variantes}
              initial="entrar"
              animate="centro"
              exit="salir"
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <Vista />
            </motion.section>
          </AnimatePresence>
        </main>
      </div>
    </MotionConfig>
  )
}
