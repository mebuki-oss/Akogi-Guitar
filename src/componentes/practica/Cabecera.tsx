import { AnimatePresence, motion, useAnimate } from 'motion/react'
import { useState } from 'react'
import { nombreVisible, useTranslation } from '../../i18n'
import { agruparPorDia, calcularRacha, minutosDelDia, type DatosPractica } from '../../lib/practiceStore'
import { Avance } from './Avance'
import { Mascota, type Animo } from './Mascota'

/** Dos reacciones que se alternan: salto y meneo. */
const REACCIONES = [
  { y: [0, 5, -24, 0, -8, 0], scaleX: [1, 1.12, 0.94, 1.08, 1, 1], scaleY: [1, 0.86, 1.08, 0.92, 1, 1] },
  { rotate: [0, -14, 12, -9, 6, 0], y: [0, -6, 0, -4, 0, 0] },
]

/** Con qué frecuencia sale cada frase rara cuando la púa está despierta. */
const SECRETA = 0.001 // una de cada mil
const ANIME = 0.08
const MEMES = 0.05

const sortear = () => ({ grupo: Math.random(), azar: Math.random() })

export function Cabecera({ datos, hoy, alAjustar }: { datos: DatosPractica; hoy: string; alAjustar: () => void }) {
  const { t, idioma } = useTranslation()
  const { nombre, meta, sesiones } = datos
  const minutos = minutosDelDia(agruparPorDia(sesiones).get(hoy))
  const racha = calcularRacha(sesiones, hoy)
  const animo: Animo = minutos <= 0 ? 'dormida' : minutos < meta ? 'contenta' : 'celebra'
  const [mascota, animar] = useAnimate<HTMLSpanElement>()
  const [suerte, setSuerte] = useState(sortear)
  const [toques, setToques] = useState(0)
  const mensajes = t.practica.mensajes(racha, Math.ceil(meta - minutos))[animo]
  const { musicos, anime, memes, secreta } = t.practica.frases

  const fraseDe = ({ grupo, azar }: ReturnType<typeof sortear>) => {
    const opciones =
      animo === 'dormida' ? mensajes
      : grupo < SECRETA ? [secreta]
      : grupo < SECRETA + ANIME ? anime
      : grupo < SECRETA + ANIME + MEMES ? memes
      : [...mensajes, ...musicos]
    return opciones[Math.floor(azar * opciones.length)]
  }
  const texto = fraseDe(suerte)
  const largo = texto.length * (idioma === 'ja' ? 2 : 1) // los caracteres japoneses ocupan el doble

  const tocar = () => {
    void animar(mascota.current, REACCIONES[toques % 2], { duration: 0.65, ease: 'easeOut' })
    setToques(toques + 1)
    let nueva = sortear()
    while (fraseDe(nueva) === texto) nueva = sortear() // nunca la misma dos veces seguidas
    setSuerte(nueva)
  }

  return (
    <section className="relative">
      <h2 className="truncate px-12 text-center text-lg text-polvo">{t.practica.saludo(nombreVisible(t, nombre))}</h2>
      <button
        type="button"
        aria-label={t.ajustes.titulo}
        aria-haspopup="dialog"
        onClick={alAjustar}
        className="absolute -top-2 -right-2.5 flex size-11 items-center justify-center rounded-full text-polvo transition-colors hover:bg-felpa hover:text-hueso"
      >
        <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M10.300 3.600h3.400l.5 2.500 1.700 1 2.400-.8 1.700 2.900-1.900 1.700v2.200l1.900 1.700-1.700 2.900-2.400-.8-1.700 1-.5 2.500h-3.400l-.5-2.500-1.700-1-2.400.8L4 14.800l1.900-1.700v-2.200L4 9.200l1.700-2.900 2.400.8 1.700-1z" />
          <circle cx={12} cy={12} r={2.800} />
        </svg>
      </button>

      <div className="mt-2 flex flex-col items-center text-center">
        <button type="button" aria-label={t.practica.pedirAnimo} onClick={tocar} className="rounded-3xl px-4">
          <span ref={mascota} className="block origin-bottom">
            <Mascota animo={animo} />
          </span>
        </button>
        <p className="mt-5 font-partitura text-5xl apaisado:mt-2 apaisado:text-4xl leading-none font-bold">
          {t.practica.dias(racha)}
        </p>
        <p className="mt-1.5 text-polvo">{t.practica.deRacha}</p>
        <div role="status" className="mt-3 flex min-h-21 items-center">
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={texto}
            className={`text-balance ${largo > 150 ? 'text-[13px]/5' : largo > 60 ? 'text-sm' : 'text-lg'}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            {texto}
          </motion.p>
        </AnimatePresence>
        </div>
      </div>

      <div className="mt-3">
        <Avance minutos={minutos} meta={meta} />
      </div>
    </section>
  )
}
