import { motion } from 'motion/react'
import { useId, useLayoutEffect, type ReactNode, type RefObject } from 'react'
import { useTranslation } from '../i18n'

interface Props {
  dialogo: RefObject<HTMLDialogElement | null>
  titulo: ReactNode
  /** «Atrás» cierra la pantalla: el botón es un aspa y no una flecha. */
  cierra: boolean
  alVolver: () => void
  /** Viene de otra pantalla completa: aparece en el acto, sin dejar ver lo de detrás. */
  seguida?: boolean
  /** A la derecha del título. */
  acciones?: ReactNode
  /** Se queda fijo abajo mientras se desplaza lo demás. */
  pie?: ReactNode
  children: ReactNode
}

/** Diálogo que ocupa toda la pantalla. El botón Atrás de Android y Escape hacen lo mismo que el de arriba. */
export function PantallaCompleta({ dialogo, titulo, cierra, alVolver, seguida = false, acciones, pie, children }: Props) {
  const { t } = useTranslation()
  const id = useId()

  // showModal atrapa el foco, y close lo devuelve al botón de origen.
  useLayoutEffect(() => {
    const d = dialogo.current!
    d.showModal()
    document.documentElement.style.overflow = 'hidden'
    return () => {
      d.close()
      document.documentElement.style.overflow = ''
    }
  }, [dialogo])

  return (
    <motion.dialog
      ref={dialogo}
      aria-labelledby={id}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return // lo que se cierra es el panel de encima
        e.preventDefault()
        alVolver()
      }}
      className="fixed inset-0 m-0 size-full max-h-none max-w-none overflow-x-hidden overflow-y-auto overscroll-contain bg-estuche text-hueso backdrop:bg-transparent"
      initial={!seguida && { opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 24, transition: { duration: 0.12, ease: 'easeIn' } }}
      transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
    >
      <div className="flex min-h-full flex-col">
        <div className="mx-auto flex w-full max-w-[480px] grow flex-col px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] apaisado:max-w-[900px] apaisado:pr-[max(1.25rem,env(safe-area-inset-right))] apaisado:pl-[max(1.25rem,env(safe-area-inset-left))] apaisado:pb-3">
          <header className="mb-4 flex items-center gap-1 apaisado:mb-1">
            <button
              type="button"
              aria-label={cierra ? t.cerrar : t.bienvenida.atras}
              onClick={alVolver}
              className="-ml-3 flex size-12 shrink-0 items-center justify-center rounded-full text-polvo transition-colors hover:bg-felpa hover:text-hueso"
            >
              <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={cierra ? 'M4 4L16 16M16 4L4 16' : 'M12.500 4L6.500 10L12.500 16'} />
              </svg>
            </button>
            <h2 id={id} className="min-w-0 grow truncate text-lg font-semibold">{titulo}</h2>
            {acciones}
          </header>
          {children}
        </div>
        {pie}
      </div>
    </motion.dialog>
  )
}
