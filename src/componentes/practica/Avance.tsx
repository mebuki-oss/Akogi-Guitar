import { motion } from 'motion/react'
import { useTranslation } from '../../i18n'

/** Minutos practicados hoy frente a la meta diaria. */
export function Avance({ minutos, meta }: { minutos: number; meta: number }) {
  const { t } = useTranslation()
  return (
    <div className="flex items-center gap-4">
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
          className={`size-full rounded-full transition-colors duration-300 ${minutos >= meta ? 'bg-afinado' : 'bg-laton'}`}
          initial={false}
          animate={{ x: `${(Math.min(1, minutos / meta) - 1) * 100}%` }} // no `width`, que recolocaría la página
          transition={{ type: 'spring', stiffness: 320, damping: 36 }}
        />
      </div>
      <p className="shrink-0 tabular-nums">{t.practica.avanceMinutos(Math.floor(minutos), meta)}</p>
    </div>
  )
}
