import { useEffect } from 'react'

/** Espacio ejecuta la acción aunque haya un botón enfocado (Intro sigue activándolo). Con un diálogo abierto no interviene. */
export function useBarraEspaciadora(accion: () => void) {
  useEffect(() => {
    const manejar = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
      e.preventDefault()
      if (e.type === 'keydown' && !e.repeat) accion()
    }
    window.addEventListener('keydown', manejar)
    window.addEventListener('keyup', manejar)
    return () => {
      window.removeEventListener('keydown', manejar)
      window.removeEventListener('keyup', manejar)
    }
  }, [accion])
}
