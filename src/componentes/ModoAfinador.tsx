import { motion } from 'motion/react'
import { useTranslation } from '../i18n'

export type Modo = 'auto' | 'manual'

export function ModoAfinador({ modo, alCambiar }: { modo: Modo; alCambiar: (modo: Modo) => void }) {
  const { t } = useTranslation()
  const modos: { valor: Modo; nombre: string; detalle: string }[] = [
    { valor: 'auto', nombre: t.afinador.auto, detalle: t.afinador.autoDetalle },
    { valor: 'manual', nombre: t.afinador.manual, detalle: t.afinador.manualDetalle },
  ]
  return (
    <div role="group" aria-label={t.afinador.modo} className="flex rounded-full bg-felpa p-1">
      {modos.map(({ valor, nombre, detalle }) => {
        const elegido = valor === modo
        return (
          <button
            key={valor}
            type="button"
            aria-pressed={elegido}
            onClick={() => alCambiar(valor)}
            className={`relative min-h-10 rounded-full px-4 font-semibold max-sm:px-3 apaisado:px-3 transition-colors ${elegido ? 'text-palisandro' : 'text-polvo hover:text-hueso'}`}
          >
            {elegido && (
              <motion.span
                layoutId="modo-afinador"
                className="absolute inset-0 rounded-full bg-hueso"
                transition={{ type: 'spring', stiffness: 480, damping: 36 }}
              />
            )}
            <span className="relative">
              {nombre} <span className="text-sm font-normal max-sm:sr-only apaisado:sr-only">({detalle})</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
