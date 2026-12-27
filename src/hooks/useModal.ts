import { useLayoutEffect, type RefObject } from 'react'

let abiertos = 0

/** Abre el diálogo mientras el componente esté montado. Con alguno abierto, lo de detrás no se desplaza. */
export function useModal(dialogo: RefObject<HTMLDialogElement | null>) {
  useLayoutEffect(() => {
    const d = dialogo.current!
    const raiz = document.documentElement.style
    d.showModal() // atrapa el foco, y close lo devuelve al botón de origen
    abiertos++
    raiz.overflow = 'hidden'
    return () => {
      d.close()
      if (!--abiertos) raiz.overflow = '' // puede haber otro debajo
    }
  }, [dialogo])
}
