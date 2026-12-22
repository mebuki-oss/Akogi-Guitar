import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from '../../i18n'
import type { Categoria } from '../../lib/practiceStore'

export interface Registrada { id: string; categoria: Categoria; minutos: number }

/** Confirma el registro y permite deshacerlo durante unos segundos. */
export function AvisoRegistro({ registrada, alDeshacer, alOcultar }: {
  registrada: Registrada | null
  alDeshacer: (id: string) => void
  alOcultar: () => void
}) {
  const { t } = useTranslation()
  useEffect(() => {
    if (!registrada) return
    const reloj = setTimeout(alOcultar, 6000)
    return () => clearTimeout(reloj)
  }, [registrada, alOcultar])

  return createPortal(
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-20 flex justify-center px-5">
      <AnimatePresence>
        {registrada && (
          <motion.div
            key={registrada.id}
            className="pointer-events-auto flex items-center gap-2 rounded-full bg-hueso py-1 pr-2 pl-5 text-palisandro"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.2 }}
          >
            {t.practica.categorias[registrada.categoria]}, {t.minutos(registrada.minutos)}
            <button type="button" className="min-h-11 rounded-full px-3 font-semibold underline underline-offset-4" onClick={() => alDeshacer(registrada.id)}>
              {t.practica.deshacer}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  )
}
