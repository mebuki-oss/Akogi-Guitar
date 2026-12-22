import { AnimatePresence, motion, useAnimate } from 'motion/react'
import { useState } from 'react'
import { nombreVisible, useTranslation } from '../../i18n'
import { agruparPorDia, calcularRacha, minutosDelDia, type DatosPractica } from '../../lib/practiceStore'
import { Mascota, type Animo } from './Mascota'

/** Dos reacciones que se alternan: salto y meneo. */
const REACCIONES = [
  { y: [0, 5, -24, 0, -8, 0], scaleX: [1, 1.12, 0.94, 1.08, 1, 1], scaleY: [1, 0.86, 1.08, 0.92, 1, 1] },
  { rotate: [0, -14, 12, -9, 6, 0], y: [0, -6, 0, -4, 0, 0] },
]

export function Cabecera({ datos, hoy }: { datos: DatosPractica; hoy: string }) {
  const { t } = useTranslation()
  const { nombre, meta, sesiones } = datos
  const minutos = minutosDelDia(agruparPorDia(sesiones).get(hoy))
  const racha = calcularRacha(sesiones, hoy)
  const animo: Animo = minutos <= 0 ? 'dormida' : minutos < meta ? 'contenta' : 'celebra'
  const [mascota, animar] = useAnimate<HTMLSpanElement>()
  const [toque, setToque] = useState<{ animo: Animo; n: number }>({ animo, n: 0 })
  const n = toque.animo === animo ? toque.n : 0 // cada estado empieza por su primer mensaje
  const opciones = t.practica.mensajes(racha, Math.ceil(meta - minutos))[animo]
  const texto = opciones[n % opciones.length]

  const tocar = () => {
    void animar(mascota.current, REACCIONES[n % 2], { duration: 0.65, ease: 'easeOut' })
    setToque({ animo, n: n + 1 })
  }

  return (
    <section>
      <h2 className="truncate text-center text-lg text-polvo">{t.practica.saludo(nombreVisible(t, nombre))}</h2>

      <div className="mt-2 flex flex-col items-center text-center">
        <button type="button" aria-label={t.practica.pedirAnimo} onClick={tocar} className="rounded-3xl px-4">
          <span ref={mascota} className="block origin-bottom">
            <Mascota animo={animo} />
          </span>
        </button>
        <p className="mt-5 font-partitura text-5xl leading-none font-bold">
          {t.practica.dias(racha)}
        </p>
        <p className="mt-1.5 text-polvo">{t.practica.deRacha}</p>
        <div role="status" className="mt-3 flex min-h-14 items-center">
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={texto}
            className="text-lg text-balance"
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

      <div className="mt-3 flex items-center gap-4">
        <div
          role="progressbar"
          aria-label={t.practica.avance}
          aria-valuemin={0}
          aria-valuemax={meta}
          aria-valuenow={Math.min(meta, Math.floor(minutos))}
          aria-valuetext={t.practica.avanceValor(Math.floor(minutos), meta)}
          className="h-2.5 grow overflow-hidden rounded-full bg-felpa-2"
        >
          <motion.div
            className={`h-full rounded-full transition-colors duration-300 ${animo === 'celebra' ? 'bg-afinado' : 'bg-laton'}`}
            initial={false}
            animate={{ width: `${Math.min(1, minutos / meta) * 100}%` }}
            transition={{ type: 'spring', stiffness: 160, damping: 26 }}
          />
        </div>
        <p className="shrink-0 tabular-nums">{t.practica.avanceMinutos(Math.floor(minutos), meta)}</p>
      </div>
    </section>
  )
}
