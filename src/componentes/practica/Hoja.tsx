import { AnimatePresence, motion, useDragControls } from 'motion/react'
import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from '../../i18n'
import { BotonBorrar } from './BotonBorrar'
import { TITULO } from './estilos'

interface Props {
  titulo: string
  alCerrar: () => void
  children: ReactNode
}

function Panel({ titulo, alCerrar, children }: Props) {
  const { t } = useTranslation()
  const dialogo = useRef<HTMLDialogElement>(null)
  const arrastre = useDragControls()
  const id = useId()

  // showModal atrapa el foco, y close lo devuelve al botón de origen.
  useLayoutEffect(() => {
    const d = dialogo.current!
    const { style } = document.documentElement
    const previo = style.overflow // puede abrirse encima de otro diálogo
    d.showModal()
    style.overflow = 'hidden'
    return () => {
      d.close()
      style.overflow = previo
    }
  }, [])

  return (
    <motion.dialog
      ref={dialogo}
      aria-labelledby={id}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return // el selector de archivos también emite cancel
        e.preventDefault()
        alCerrar()
      }}
      className="fixed inset-0 m-0 flex size-full max-h-none max-w-none items-end justify-center overflow-hidden bg-transparent text-hueso backdrop:bg-transparent sm:pb-6 apaisado:pr-[env(safe-area-inset-right)] apaisado:pb-0 apaisado:pl-[env(safe-area-inset-left)]"
    >
      <motion.div
        className="absolute inset-0 bg-velo"
        onClick={alCerrar}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
      />
      <motion.div
        className="relative max-h-[90dvh] w-full max-w-[480px] overflow-y-auto rounded-t-3xl bg-felpa px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:rounded-3xl apaisado:max-h-[calc(100dvh-0.75rem)] apaisado:max-w-[640px] apaisado:overscroll-contain apaisado:rounded-b-none apaisado:pb-[max(1rem,env(safe-area-inset-bottom))]"
        initial={{ y: '110%' }}
        animate={{ y: 0 }}
        exit={{ y: '110%', transition: { duration: 0.16, ease: 'easeIn' } }}
        transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
        drag="y"
        dragListener={false}
        dragControls={arrastre}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.7 }}
        onDragEnd={(_, { offset, velocity }) => (offset.y > 90 || velocity.y > 500) && alCerrar()}
      >
        <div className="apaisado:sticky apaisado:top-0 apaisado:z-10 apaisado:bg-felpa apaisado:pb-2">
          <div className="flex cursor-grab touch-none justify-center py-3 apaisado:pt-2 apaisado:pb-1" onPointerDown={(e) => arrastre.start(e)}>
            <span className="h-1.5 w-11 rounded-full bg-costura" />
          </div>
          <div className="mb-4 flex items-center justify-between apaisado:mb-0">
            <h2 id={id} className={TITULO}>{titulo}</h2>
            <BotonBorrar etiqueta={t.cerrar} alBorrar={alCerrar} />
          </div>
        </div>
        {children}
      </motion.div>
    </motion.dialog>
  )
}

/** Panel inferior que se cierra con Escape, tocando fuera o arrastrando. */
export const Hoja = ({ abierta, ...panel }: Props & { abierta: boolean }) => (
  <AnimatePresence>{abierta && <Panel {...panel} />}</AnimatePresence>
)
