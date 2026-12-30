import { useLayoutEffect, type RefObject } from 'react'

let abiertos = 0

/** Abre el diálogo mientras el componente esté montado. Con alguno abierto, lo de detrás no se desplaza. */
export function useModal(dialogo: RefObject<HTMLDialogElement | null>) {
  useLayoutEffect(() => {
    const d = dialogo.current!
    const raiz = document.documentElement
    d.showModal() // atrapa el foco, y close lo devuelve al botón de origen
    abiertos++
    raiz.style.overflow = 'hidden'
    raiz.dataset.tapado = '' // lo de detrás deja de animarse (index.css)
    return () => {
      d.close()
      if (--abiertos) return // hay otro debajo
      raiz.style.overflow = ''
      delete raiz.dataset.tapado
    }
  }, [dialogo])
}
